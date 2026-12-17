import pino from "pino";
import { createApp } from "./app";

const logger = pino({ name: "bithub-api" });
const PORT = Number(process.env.PORT || 3002);

const { app, store } = createApp();

app.listen(PORT, () => {
  logger.info(
    {
      port: PORT,
      authProvider: process.env.AUTH_PROVIDER || "clerk",
      clubs: store.clubs.length,
      events: store.clubEvents.length,
      subjects: Object.keys(store.subjectsSnapshot).length,
      featureClubEmail: store.featureClubEmail,
    },
    `BitHub Prospero /v2 API listening on http://localhost:${PORT}`
  );
});
