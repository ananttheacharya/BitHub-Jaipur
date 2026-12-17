import { Router } from "express";
import { createRequireUser, reqMeta, type AuthedRequest } from "../../auth/requireUser";
import { httpError } from "../../lib/errors";
import type { ProsperoStore } from "../../lib/store";

export function subjectsRouter(store: ProsperoStore): Router {
  const r = Router();
  const requireUser = createRequireUser(store);

  // GET /v2/subjects?semester=
  r.get("/subjects", (req, res) => {
    const sem = req.query.semester ? Number(req.query.semester) : null;
    const all = Object.values(store.subjectsSnapshot) as Array<Record<string, unknown>>;
    const filtered = all
      .filter((s) => !sem || Number(s.semester) === sem)
      .map((s) => ({
        code: s.code,
        name: s.name,
        semester: s.semester,
        kind: s.kind || "theory",
        syllabus: s.syllabus || null,
        moduleCount: Array.isArray(s.modules) ? s.modules.length : 0,
        resourceCount: Array.isArray(s.resources) ? s.resources.length : 0,
        coursePackCount: Array.isArray(s.coursePacks) ? s.coursePacks.length : 0,
        pyqCount: Array.isArray(s.pyqs) ? s.pyqs.length : 0,
        bookCount: Array.isArray(s.books) ? s.books.length : 0,
        lab: s.lab || null,
      }));
    res.json({ items: filtered });
  });

  // GET /v2/subjects/:code
  r.get("/subjects/:code", (req, res, next) => {
    try {
      const code = String(req.params.code || "").toUpperCase();
      const subject = store.subjectsSnapshot[code];
      if (!subject) throw httpError(404, "SUBJECT_NOT_FOUND", `Subject ${code} not found.`);
      res.json(subject);
    } catch (err) {
      next(err);
    }
  });

  // GET /v2/subjects/:code/modules/:n — unified M7 + M8 module payload with curated videos
  r.get("/subjects/:code/modules/:n", requireUser({ optional: true }), (req: AuthedRequest, res, next) => {
    try {
      const code = String(req.params.code || "").toUpperCase();
      const modNum = Number(req.params.n);
      const subject = store.subjectsSnapshot[code] as Record<string, unknown> | undefined;
      if (!subject) throw httpError(404, "SUBJECT_NOT_FOUND", `Subject ${code} not found.`);

      const modules = (subject.modules as Array<Record<string, unknown>>) || [];
      const mod = modules.find((m) => Number(m.n) === modNum);
      if (!mod) throw httpError(404, "MODULE_NOT_FOUND", `Module ${modNum} not found in ${code}.`);

      const resources = ((subject.resources as Array<Record<string, unknown>>) || []).filter((resItem) => {
        if (Number(resItem.module) === modNum) return true;
        if (Array.isArray(resItem.modules) && resItem.modules.map(Number).includes(modNum)) return true;
        return false;
      });

      const notes = {
        handwritten: resources.filter((x) => x.kind === "handwritten"),
        quick: resources.filter((x) => x.kind === "quick"),
        full: resources.filter((x) => x.kind === "full" || !x.kind),
        slides: resources.filter((x) => x.kind === "slides"),
      };

      const rawTopics = Array.isArray(mod.topics) ? (mod.topics as string[]) : [];
      const doneSet = req.user ? store.lecProgress.get(req.user.id) : undefined;
      const modVideos = store.videos.filter(
        (v) => v.subjectCode === code && v.moduleNumber === modNum && v.isAvailable
      );

      const topics = rawTopics.map((title, idx) => {
        const topicKey = `${code}:${modNum}:${idx}`;
        const vids = modVideos
          .filter((v) => v.topicKey === topicKey || (idx === 0 && v.topicKey === `${code}:${modNum}:0`))
          .sort((a, b) => a.option - b.option)
          .slice(0, 2)
          .map((v) => ({
            id: v.id,
            option: v.option,
            title: v.title,
            channel: v.channel,
            durationSec: v.durationSec,
            youtubeId: v.youtubeId,
            lang: v.lang,
          }));
        return {
          id: topicKey,
          title,
          completed: Boolean(doneSet?.has(topicKey)),
          videos: vids,
        };
      });

      const prevMod = modules.find((m) => Number(m.n) === modNum - 1);
      const nextMod = modules.find((m) => Number(m.n) === modNum + 1);

      res.json({
        subject: { code, name: subject.name, semester: subject.semester },
        module: {
          n: modNum,
          title: mod.title,
          summary: mod.summary || "",
          syllabusTopics: rawTopics,
        },
        notes,
        coursePacks: subject.coursePacks || [],
        topics,
        pyq: {
          questionCount: Array.isArray(subject.pyqs) ? subject.pyqs.length : 0,
          papers: subject.pyqs || [],
        },
        practice: {
          available: true,
          route: `/#/practice/${code}?module=${modNum}`,
        },
        books: subject.books || [],
        lab: subject.lab || null,
        prev: prevMod ? { n: prevMod.n, title: prevMod.title } : null,
        next: nextMod ? { n: nextMod.n, title: nextMod.title } : null,
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /v2/subjects/:code/pyqs
  r.get("/subjects/:code/pyqs", (req, res, next) => {
    try {
      const code = String(req.params.code || "").toUpperCase();
      const subject = store.subjectsSnapshot[code] as Record<string, unknown> | undefined;
      if (!subject) throw httpError(404, "SUBJECT_NOT_FOUND", `Subject ${code} not found.`);
      res.json({ code, papers: subject.pyqs || [] });
    } catch (err) {
      next(err);
    }
  });

  // Per-user topic progress (M8 — strictly isolated per user)
  r.get("/me/progress", requireUser(), (req: AuthedRequest, res) => {
    const subjectFilter = req.query.subject ? String(req.query.subject).toUpperCase() : null;
    const set = store.lecProgress.get(req.user!.id) ?? new Set<string>();
    const completedTopicIds = [...set].filter((k) => !subjectFilter || k.startsWith(`${subjectFilter}:`));
    res.json({ completedTopicIds });
  });

  r.put("/me/progress/topics/:topicId", requireUser(), (req: AuthedRequest, res) => {
    const topicId = String(req.params.topicId);
    let set = store.lecProgress.get(req.user!.id);
    if (!set) {
      set = new Set<string>();
      store.lecProgress.set(req.user!.id, set);
    }
    set.add(topicId);
    store.audit({
      ...reqMeta(req),
      action: "lec_progress.mark_done",
      entityType: "topic",
      entityId: topicId,
    });
    res.json({ topicId, completed: true });
  });

  r.delete("/me/progress/topics/:topicId", requireUser(), (req: AuthedRequest, res) => {
    const topicId = String(req.params.topicId);
    const set = store.lecProgress.get(req.user!.id);
    set?.delete(topicId);
    store.audit({
      ...reqMeta(req),
      action: "lec_progress.unmark_done",
      entityType: "topic",
      entityId: topicId,
    });
    res.json({ topicId, completed: false });
  });

  return r;
}
