/* ============================================================
 * data/a2z.js — A2Z Guided Path (Steps 1–8 live, Steps 9–17 coming).
 * All explanations and problem hints are original BitHub text.
 * Path sequence credits Striver's A2Z DSA Sheet on TakeUForward.
 * ============================================================ */
(function () {
  'use strict';
  const DSA = (window.DSA = window.DSA || {});
  const TUF_SHEET = 'https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2';

  DSA.A2Z_META = {
    title: 'A2Z Guided Path',
    tufUrl: TUF_SHEET,
    attribution: 'Step sequence inspired by Striver’s A2Z DSA Sheet on TakeUForward; all explanations, hints, and interactive visualizers are original to BitHub.',
  };

  DSA.a2z = [
    /* ======================== STEP 1 ======================== */
    {
      step: 1,
      slug: 'basics',
      status: 'live',
      title: 'Learn the Basics',
      tagline: 'Asymptotic growth, number theory primitives, first recursion mental models, and frequency hashing.',
      subtopics: ['Time & Space Complexity', 'Basic Maths', 'GCD & Primes', 'Recursion Intro', 'Frequency Hashing'],
      viz: {
        id: 'a2z-basics',
        defaultVariant: 'gcd',
        variants: ['gcd', 'freq', 'sieve'],
        title: 'Basics Visualizer · Euclidean GCD, Frequency Hash & Sieve',
      },
      explanation: `Every fast algorithm rests on four habits you build here: estimating growth before writing code, extracting digits or divisors without wasted loops, trusting a recursive base case, and trading a little memory for O(1) lookups.

### Complexity intuition
- Drop constants and lower-order terms: \`3n² + 20n + 5\` grows as **O(n²)**.
- A rough budget for online judges is ~10⁸ elementary operations per second: \`n ≤ 10⁵\` allows **O(n log n)**, while \`n ≤ 10³\` permits **O(n²)**.
- Always count **auxiliary space** (hash maps, arrays, and the recursion call stack) alongside time.

### Maths & Hashing fundamentals
- **Digit extraction** loops \`while n > 0\` taking \`n % 10\` and \`n = floor(n / 10)\` in **O(log₁₀ n)** steps.
- **Euclidean GCD** uses \`gcd(a, b) = gcd(b, a mod b)\` and shrinks the pair logarithmically in **O(log min(a, b))**.
- **Divisors & primality** only need to check up to \`√n\` because factors come in pairs \`(d, n / d)\`. For many primes up to \`n\`, the **Sieve of Eratosthenes** runs in **O(n log log n)**.
- **Frequency hashing** replaces repeated O(n) scans with a single O(n) pass into a map or fixed array (for bounded keys like \`a..z\`).

| Pattern | Time | Extra Space | Typical Use |
|---|---|---|---|
| Digit scan | O(log₁₀ n) | O(1) | Reverse, palindrome, Armstrong checks |
| Euclidean GCD | O(log min(a, b)) | O(1) | Fractions, LCM, cyclic shifts |
| Trial division | O(√n) | O(1) | Primality & divisor enumeration |
| Frequency map | O(n) | O(k) distinct | Counts, duplicates, majority checks |`,
      problems: [
        {
          id: 'a2z-1-palindrome-number',
          title: 'Palindrome Number',
          difficulty: 'Easy',
          topic: 'Basic Maths',
          hint: 'Negative numbers cannot be palindromes. Reverse only the second half of the digits and compare it with the remaining prefix to avoid integer overflow.',
          leetcode: 'https://leetcode.com/problems/palindrome-number/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-1-reverse-integer',
          title: 'Reverse Integer',
          difficulty: 'Medium',
          topic: 'Basic Maths',
          hint: 'Pop each trailing digit with `% 10` and check whether `rev > INT_MAX / 10` (or below `INT_MIN / 10`) right before multiplying by 10.',
          leetcode: 'https://leetcode.com/problems/reverse-integer/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-1-gcd-array',
          title: 'Find Greatest Common Divisor of Array',
          difficulty: 'Easy',
          topic: 'GCD',
          hint: 'Find the minimum and maximum values in a single linear pass, then apply the Euclidean remainder loop `a, b = b, a % b`.',
          leetcode: 'https://leetcode.com/problems/find-greatest-common-divisor-of-array/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-1-fibonacci',
          title: 'Fibonacci Number',
          difficulty: 'Easy',
          topic: 'Recursion Intro',
          hint: 'Write the recurrence `F(n) = F(n - 1) + F(n - 2)` to see the call tree, then notice only the last two values are needed for an O(n) time, O(1) space loop.',
          leetcode: 'https://leetcode.com/problems/fibonacci-number/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-1-valid-palindrome',
          title: 'Valid Palindrome',
          difficulty: 'Easy',
          topic: 'Recursion / Two Pointers',
          hint: 'Advance two indices inward from both ends, skipping non-alphanumeric characters and comparing lowercased pairs until the pointers cross.',
          leetcode: 'https://leetcode.com/problems/valid-palindrome/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-1-most-frequent',
          title: 'Frequency of the Most Frequent Element',
          difficulty: 'Medium',
          topic: 'Hashing & Window',
          hint: 'Sort the array first so raising elements in a window `[l..r]` to match `a[r]` costs `a[r] * (r - l + 1) - windowSum`; shrink `l` whenever that cost exceeds `k`.',
          leetcode: 'https://leetcode.com/problems/frequency-of-the-most-frequent-element/',
          tuf: TUF_SHEET,
        },
      ],
    },

    /* ======================== STEP 2 ======================== */
    {
      step: 2,
      slug: 'sorting',
      status: 'live',
      title: 'Sorting Techniques',
      tagline: 'Quadratic baselines (Selection, Bubble, Insertion) and divide-and-conquer workhorses (Merge, Quick).',
      subtopics: ['Selection Sort', 'Bubble Sort', 'Insertion Sort', 'Merge Sort', 'Quick Sort', 'Stability'],
      viz: {
        id: 'sort',
        defaultVariant: 'merge',
        variants: ['selection', 'bubble', 'insertion', 'merge', 'quick'],
        title: 'Sorting Visualizer · Selection, Bubble, Insertion, Merge & Quick',
      },
      explanation: `Sorting organizes data so binary search, duplicate detection, and greedy sweeps become effortless. Understanding **how** each sort moves elements also unlocks interview patterns like inversion counting (Merge Sort) and k-th selection (Quick Sort partition).

### The five core algorithms
- **Selection Sort** scans the unsorted suffix for the minimum and swaps it into place. Always O(n²) comparisons, at most \`n − 1\` swaps, not stable.
- **Bubble Sort** swaps out-of-order neighbors so the largest remaining item drifts right each pass. With an early-exit flag, already-sorted input finishes in **O(n)**.
- **Insertion Sort** grows a sorted prefix by shifting larger items right to insert the next key. Stable and very fast on nearly sorted or tiny arrays.
- **Merge Sort** splits the array in half recursively and merges two sorted halves in linear time. Guaranteed **O(n log n)** and **stable**, using O(n) auxiliary space.
- **Quick Sort** picks a pivot, partitions smaller items left and larger items right, and recurses in place. Average **O(n log n)** with tiny constant factors; randomized or median-of-three pivot avoids O(n²) worst cases.

| Algorithm | Best | Average | Worst | Space | Stable |
|---|---|---|---|---|---|
| Selection | O(n²) | O(n²) | O(n²) | O(1) | No |
| Bubble | O(n) | O(n²) | O(n²) | O(1) | Yes |
| Insertion | O(n) | O(n²) | O(n²) | O(1) | Yes |
| Merge | O(n log n) | O(n log n) | O(n log n) | O(n) | Yes |
| Quick | O(n log n) | O(n log n) | O(n²) | O(log n) | No |`,
      problems: [
        {
          id: 'a2z-2-sort-an-array',
          title: 'Sort an Array',
          difficulty: 'Medium',
          topic: 'Merge / Quick Sort',
          hint: 'Implement Merge Sort (or Heap Sort) to guarantee O(n log n) worst-case time even on adversarial inputs with many duplicates.',
          leetcode: 'https://leetcode.com/problems/sort-an-array/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-2-merge-sorted-array',
          title: 'Merge Sorted Array',
          difficulty: 'Easy',
          topic: 'Merge Step',
          hint: 'Fill `nums1` from the back (`m + n - 1` down to `0`) by placing the larger tail element each step—no extra buffer required.',
          leetcode: 'https://leetcode.com/problems/merge-sorted-array/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-2-sort-list',
          title: 'Sort List',
          difficulty: 'Medium',
          topic: 'Merge Sort on LL',
          hint: 'Split the linked list at its middle with fast/slow pointers, recursively sort both halves, and merge the two sorted lists.',
          leetcode: 'https://leetcode.com/problems/sort-list/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-2-squares-sorted',
          title: 'Squares of a Sorted Array',
          difficulty: 'Easy',
          topic: 'Two-Way Merge',
          hint: 'The largest squares sit at the two ends of the sorted array. Compare `|nums[l]|` and `|nums[r]|` and fill the output array from right to left.',
          leetcode: 'https://leetcode.com/problems/squares-of-a-sorted-array/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-2-kth-largest',
          title: 'Kth Largest Element in an Array',
          difficulty: 'Medium',
          topic: 'Quickselect Partition',
          hint: 'Use a randomized partition (Quickselect) to recurse only into the half containing index `n - k`, achieving O(n) average time.',
          leetcode: 'https://leetcode.com/problems/kth-largest-element-in-an-array/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-2-reverse-pairs',
          title: 'Reverse Pairs',
          difficulty: 'Hard',
          topic: 'Merge Sort Counting',
          hint: 'During Merge Sort, before merging two sorted halves `L` and `R`, count pairs with `L[i] > 2 * R[j]` using a single monotonic pointer `j`.',
          leetcode: 'https://leetcode.com/problems/reverse-pairs/',
          tuf: TUF_SHEET,
        },
      ],
    },

    /* ======================== STEP 3 ======================== */
    {
      step: 3,
      slug: 'arrays',
      status: 'live',
      title: 'Arrays (Easy → Medium → Hard)',
      tagline: 'In-place two-pointer compacts, Kadane’s subarray DP, prefix-sum hashing, and Dutch National Flag partitioning.',
      subtopics: ['Two Pointers', 'Kadane’s Algorithm', 'Prefix Sum + Hash', 'Dutch National Flag', '3-Sum / K-Sum'],
      viz: {
        id: 'a2z-arrays',
        defaultVariant: 'kadane',
        variants: ['kadane', 'dnf', 'twoptr', 'prefix'],
        title: 'Arrays Visualizer · Kadane, Dutch Flag, Two-Pointer & Prefix Sum',
      },
      explanation: `Most array interview problems start with an obvious O(n²) or O(n³) nested loop and collapse to **O(n)** once you spot one of four structural invariants:

### Core linear-time patterns
- **Two Pointers (Same or Opposite Direction):** Use a slow write index and fast scan index to deduplicate or compact in place without extra arrays; use left/right pointers on sorted arrays to shrink a pair-sum search in O(n).
- **Kadane’s Algorithm (Maximum Subarray):** Maintain the best subarray sum *ending at index i*. If the running sum turns negative, keeping it can only hurt future elements, so restart fresh at \`a[i]\`.
- **Prefix Sum + Hash Map:** Since \`sum(L..R) = pref[R+1] − pref[L]\`, finding subarrays summing to \`k\` reduces to counting how many earlier prefixes equalled \`currPref − k\`.
- **Dutch National Flag (3-Way Partition):** Maintain three boundaries \`low\`, \`mid\`, \`high\` so \`[0..low-1]\` holds 0s, \`[low..mid-1]\` holds 1s, and \`[high+1..n-1]\` holds 2s in a single pass.

| Pattern | Replaces | Optimal Time | Extra Space |
|---|---|---|---|
| Two-pointer in-place | O(n) copy / O(n²) shift | O(n) | O(1) |
| Kadane’s scan | O(n²) all subarrays | O(n) | O(1) |
| Prefix sum + hash | O(n²) range sums | O(n) | O(n) |
| Dutch National Flag | Two-pass count / sort | O(n) | O(1) |`,
      problems: [
        {
          id: 'a2z-3-remove-duplicates',
          title: 'Remove Duplicates from Sorted Array',
          difficulty: 'Easy',
          topic: 'Two Pointers',
          hint: 'Keep a write pointer `w` for the last unique slot; whenever `nums[r] != nums[w]`, increment `w` and copy `nums[r]` there.',
          leetcode: 'https://leetcode.com/problems/remove-duplicates-from-sorted-array/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-3-move-zeroes',
          title: 'Move Zeroes',
          difficulty: 'Easy',
          topic: 'Two Pointers',
          hint: 'Track the next slot for a non-zero element; swap every non-zero element you encounter into that slot and advance it.',
          leetcode: 'https://leetcode.com/problems/move-zeroes/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-3-two-sum',
          title: 'Two Sum',
          difficulty: 'Easy',
          topic: 'Hashing',
          hint: 'As you scan each value `x`, look up `target - x` in a hash map of previously seen indices before storing `x -> i`.',
          leetcode: 'https://leetcode.com/problems/two-sum/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-3-sort-colors',
          title: 'Sort Colors',
          difficulty: 'Medium',
          topic: 'Dutch National Flag',
          hint: 'Use `low`, `mid`, `high`. When `a[mid] == 2`, swap with `a[high]` and decrement `high` WITHOUT incrementing `mid`, because the swapped value is uninspected.',
          leetcode: 'https://leetcode.com/problems/sort-colors/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-3-max-subarray',
          title: 'Maximum Subarray',
          difficulty: 'Medium',
          topic: 'Kadane',
          hint: 'Initialize both `curr` and `best` to `nums[0]` (handles all-negative arrays cleanly), then update `curr = max(x, curr + x)` and `best = max(best, curr)`.',
          leetcode: 'https://leetcode.com/problems/maximum-subarray/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-3-subarray-sum-k',
          title: 'Subarray Sum Equals K',
          difficulty: 'Medium',
          topic: 'Prefix Sum + Hash',
          hint: 'Seed a frequency map with `{ 0: 1 }` for the empty prefix; at each running sum `pref`, add `freq[pref - k]` to the answer, then increment `freq[pref]`.',
          leetcode: 'https://leetcode.com/problems/subarray-sum-equals-k/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-3-3sum',
          title: '3Sum',
          difficulty: 'Medium',
          topic: 'Sorting + Two Pointers',
          hint: 'Sort the array, fix `nums[i]` (skipping identical values of `nums[i]`), and run a two-pointer pair search for `-nums[i]` on `[i + 1 .. n - 1]`.',
          leetcode: 'https://leetcode.com/problems/3sum/',
          tuf: TUF_SHEET,
        },
      ],
    },

    /* ======================== STEP 4 ======================== */
    {
      step: 4,
      slug: 'binary-search',
      status: 'live',
      title: 'Binary Search (1D, 2D & On Answer)',
      tagline: 'Eliminate half the search space every step using lower/upper bounds, rotated pivots, and monotonic predicates.',
      subtopics: ['Lower & Upper Bound', 'Rotated Arrays', 'Binary Search on Answer', '2D Matrix Search'],
      viz: {
        id: 'a2z-bsearch',
        defaultVariant: 'lower',
        variants: ['lower', 'answer', 'matrix'],
        title: 'Binary Search Visualizer · Lower Bound, Search on Answer & 2D Matrix',
      },
      explanation: `Binary search is far broader than finding a number in a sorted array. Whenever a yes/no predicate \`ok(x)\` stays **false** up to some threshold and **true** thereafter (or vice versa), you can locate the boundary in **O(log range)** checks.

### Three templates that cover almost every problem
- **Lower Bound (\`first i with a[i] >= target\`):** Maintain \`ans = n\`; whenever \`a[mid] >= target\`, record \`ans = mid\` and move \`hi = mid - 1\`; otherwise move \`lo = mid + 1\`. Upper bound simply changes \`>=\` to \`>\`.
- **Binary Search on Answer:** When asked for the *minimum capacity, speed, or max-page limit* that makes a task feasible, define \`feasible(mid)\` in O(n), bound \`[lo..hi]\`, and bisect the answer space in **O(n log(hi − lo))**.
- **2D Sorted Matrix:** If every row is sorted and \`mat[r][0] > mat[r-1][C-1]\`, map a virtual 1D index \`mid ∈ [0..R·C − 1]\` via \`r = floor(mid / C)\`, \`c = mid % C\` for **O(log(R·C))** lookup.

### Common pitfalls
- Compute \`mid = lo + Math.floor((hi - lo) / 2)\` to prevent 32-bit overflow in C++/Java.
- Always confirm your update strictly shrinks \`hi - lo\` on every branch so the loop cannot stall.`,
      problems: [
        {
          id: 'a2z-4-binary-search',
          title: 'Binary Search',
          difficulty: 'Easy',
          topic: '1D Binary Search',
          hint: 'Maintain the closed interval `[lo, hi]` with `while lo <= hi`; compare `nums[mid]` with `target` and discard the half that cannot contain it.',
          leetcode: 'https://leetcode.com/problems/binary-search/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-4-search-insert',
          title: 'Search Insert Position',
          difficulty: 'Easy',
          topic: 'Lower Bound',
          hint: 'This is the exact definition of lower bound: find the smallest index `i` where `nums[i] >= target` (or `n` if every element is smaller).',
          leetcode: 'https://leetcode.com/problems/search-insert-position/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-4-first-last-pos',
          title: 'Find First and Last Position of Element in Sorted Array',
          difficulty: 'Medium',
          topic: 'Lower & Upper Bound',
          hint: 'Run lower bound for `target` to get the first index, and `upperBound(target) - 1` (or lower bound for `target + 1`) to get the last index.',
          leetcode: 'https://leetcode.com/problems/find-first-and-last-position-of-element-in-sorted-array/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-4-rotated-search',
          title: 'Search in Rotated Sorted Array',
          difficulty: 'Medium',
          topic: 'Rotated Array',
          hint: 'At every `mid`, at least one half (`[lo..mid]` or `[mid..hi]`) is strictly sorted. Check whether `target` lies inside the sorted half to decide which side to keep.',
          leetcode: 'https://leetcode.com/problems/search-in-rotated-sorted-array/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-4-koko-bananas',
          title: 'Koko Eating Bananas',
          difficulty: 'Medium',
          topic: 'Search on Answer',
          hint: 'Search speed `k ∈ [1, max(piles)]`. For a candidate `k`, total hours is `sum(ceil(p / k))`. If `hours <= h`, record `k` and try smaller speeds.',
          leetcode: 'https://leetcode.com/problems/koko-eating-bananas/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-4-ship-packages',
          title: 'Capacity To Ship Packages Within D Days',
          difficulty: 'Medium',
          topic: 'Search on Answer',
          hint: 'Minimum possible capacity is `max(weights)` and maximum is `sum(weights)`. Greedily pack consecutive weights into each day to test feasibility.',
          leetcode: 'https://leetcode.com/problems/capacity-to-ship-packages-within-d-days/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-4-search-2d-matrix',
          title: 'Search a 2D Matrix',
          difficulty: 'Medium',
          topic: '2D Binary Search',
          hint: 'Treat the `R × C` matrix as a flattened sorted array of length `R * C`, translating `mid` to row `Math.floor(mid / C)` and col `mid % C`.',
          leetcode: 'https://leetcode.com/problems/search-a-2d-matrix/',
          tuf: TUF_SHEET,
        },
      ],
    },

    /* ======================== STEP 5 ======================== */
    {
      step: 5,
      slug: 'strings',
      status: 'live',
      title: 'Strings (Basic & Medium)',
      tagline: 'Palindrome pointers, fixed-alphabet frequency tables, rolling hashes, and KMP prefix-function matching.',
      subtopics: ['Palindromes', 'Anagrams & Frequency', 'Isomorphism', 'Rolling Hash Intuition', 'KMP Prefix Table'],
      viz: {
        id: 'a2z-strings',
        defaultVariant: 'kmp',
        variants: ['palindrome', 'anagram', 'kmp'],
        title: 'Strings Visualizer · Palindrome, Anagram Balance & KMP Match',
      },
      explanation: `Strings behave like arrays of characters with two special advantages: the alphabet is small (26 lowercase letters or 128 ASCII codes, giving O(1)-space frequency arrays), and substrings share overlapping prefixes that avoid re-scanning text.

### Core string techniques
- **Two Pointers & Expand-Around-Center:** Check palindromes inward in O(n), or expand outward from each of the \`2n − 1\` centers (odd and even lengths) to find the longest palindromic substring in O(n²) time and O(1) space.
- **Frequency & Bijection Tables:** Anagrams verify that adding \`+1\` for \`s[i]\` and \`−1\` for \`t[i]\` leaves all 26 counters at zero. Isomorphic strings enforce a one-to-one mapping in *both* directions.
- **KMP (Prefix Function \`lps[]\`) Intuition:** Naive substring search wastes work by backing \`i\` up after a mismatch. KMP precomputes \`lps[k]\` — the longest proper prefix of \`pat[0..k]\` that is also a suffix — so on a mismatch at \`pat[j]\`, we simply set \`j = lps[j − 1]\` and never move \`i\` backward: **O(n + m)** guaranteed.
- **Rolling Hash (Rabin-Karp) Intuition:** View a substring as a base-\`B\` polynomial mod a large prime \`M\`. Sliding the window by one character updates the hash in O(1) by subtracting the outgoing character, multiplying by \`B\`, and adding the incoming character.

| Technique | Time | Extra Space | Best For |
|---|---|---|---|
| Two-pointer palindrome | O(n) | O(1) | Symmetry & reversal |
| 26-bucket frequency | O(n) | O(1) | Anagrams, character counts |
| KMP (\`lps[]\`) | O(n + m) | O(m) | Guaranteed linear pattern match |
| Rolling hash | O(n + m) avg | O(1) | Multiple patterns, repeated substrings |`,
      problems: [
        {
          id: 'a2z-5-reverse-words',
          title: 'Reverse Words in a String',
          difficulty: 'Medium',
          topic: 'String Parsing',
          hint: 'Trim outer spaces, collect non-empty words (or reverse the whole buffer in place and then reverse each individual word), and join with single spaces.',
          leetcode: 'https://leetcode.com/problems/reverse-words-in-a-string/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-5-longest-common-prefix',
          title: 'Longest Common Prefix',
          difficulty: 'Easy',
          topic: 'Prefix Scan',
          hint: 'Scan column by column across all strings using the first string as reference and stop at the first mismatch or end-of-string.',
          leetcode: 'https://leetcode.com/problems/longest-common-prefix/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-5-valid-anagram',
          title: 'Valid Anagram',
          difficulty: 'Easy',
          topic: 'Frequency Balance',
          hint: 'Reject immediately if lengths differ. Maintain a 26-slot integer array: `+1` for `s[i]`, `-1` for `t[i]`, and verify every bucket ends at `0`.',
          leetcode: 'https://leetcode.com/problems/valid-anagram/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-5-isomorphic-strings',
          title: 'Isomorphic Strings',
          difficulty: 'Easy',
          topic: 'Bijection Mapping',
          hint: 'Track mappings in both directions (`s -> t` and `t -> s`), or compare the last-seen index of `s[i]` and `t[i]` at every step.',
          leetcode: 'https://leetcode.com/problems/isomorphic-strings/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-5-sort-by-frequency',
          title: 'Sort Characters By Frequency',
          difficulty: 'Medium',
          topic: 'Frequency Buckets',
          hint: 'Count frequencies first, then place characters into buckets indexed by count `1..n` so you can read from highest bucket down in O(n) without sorting.',
          leetcode: 'https://leetcode.com/problems/sort-characters-by-frequency/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-5-first-occurrence',
          title: 'Find the Index of the First Occurrence in a String',
          difficulty: 'Easy',
          topic: 'KMP / Substring Match',
          hint: 'Build the `lps[]` prefix array for `needle` in O(m), then walk `haystack` once with pointer `i` never moving backward for O(n + m) time.',
          leetcode: 'https://leetcode.com/problems/find-the-index-of-the-first-occurrence-in-a-string/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-5-longest-palindrome-sub',
          title: 'Longest Palindromic Substring',
          difficulty: 'Medium',
          topic: 'Expand Around Center',
          hint: 'For each index `i`, expand outward from `(i, i)` for odd palindromes and `(i, i + 1)` for even palindromes, keeping track of the widest span.',
          leetcode: 'https://leetcode.com/problems/longest-palindromic-substring/',
          tuf: TUF_SHEET,
        },
      ],
    },

    /* ======================== STEP 6 ======================== */
    {
      step: 6,
      slug: 'linked-list',
      status: 'live',
      title: 'Linked List',
      tagline: 'Singly and doubly linked pointer rewiring, dummy sentinels, fast & slow pointers, and in-place reversal.',
      subtopics: ['Singly & Doubly LL', 'Dummy Head Pattern', 'In-Place Reversal', 'Fast & Slow Pointers', 'Floyd Cycle Detection'],
      viz: {
        id: 'a2z-linkedlist',
        defaultVariant: 'reverse',
        variants: ['reverse', 'fastslow', 'cycle'],
        title: 'Linked List Visualizer · Reversal, Fast/Slow Middle & Floyd Cycle',
      },
      explanation: `Linked lists trade O(1) random access for O(1) pointer rewiring. Nearly every bug in linked-list code comes from losing a reference before redirecting \`.next\` or forgetting the head edge case.

### Four habits that eliminate pointer bugs
- **Save \`next\` before rewiring:** In iterative reversal, always write \`next = cur.next\` *before* setting \`cur.next = prev\`, then slide \`prev = cur; cur = next\`.
- **Use a Dummy (Sentinel) Head:** Whenever the head node itself might be deleted or moved (merging lists, removing the n-th node from the end, reversing k-groups), attach \`dummy.next = head\` and return \`dummy.next\`.
- **Fast & Slow Pointers (Tortoise & Hare):** Moving \`slow\` by 1 and \`fast\` by 2 locates the middle node in a single pass. If a cycle exists, \`fast\` gains 1 node per step inside the loop and is guaranteed to meet \`slow\`.
- **Finding the Cycle Entry:** Once \`slow\` and \`fast\` meet, reset one pointer to \`head\` and advance both by 1 step at a time—they meet at the exact cycle start because the distance from \`head\` to entry equals the remaining loop distance (mod cycle length).

| Operation / Pattern | Time | Extra Space | Key Invariant |
|---|---|---|---|
| Insert / delete given predecessor | O(1) | O(1) | Update new node pointers first |
| Iterative reversal | O(n) | O(1) | \`prev\` is reversed prefix head |
| Middle node (fast/slow) | O(n) | O(1) | \`fast\` moves 2× speed of \`slow\` |
| Floyd cycle + entry | O(n) | O(1) | Meet inside loop, then reset to head |`,
      problems: [
        {
          id: 'a2z-6-middle-ll',
          title: 'Middle of the Linked List',
          difficulty: 'Easy',
          topic: 'Fast & Slow Pointer',
          hint: 'Start `slow = fast = head` and loop `while fast && fast.next`: advance `slow` by 1 and `fast` by 2. When the loop ends, `slow` sits at the middle.',
          leetcode: 'https://leetcode.com/problems/middle-of-the-linked-list/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-6-reverse-ll',
          title: 'Reverse Linked List',
          difficulty: 'Easy',
          topic: 'In-Place Reversal',
          hint: 'Maintain three pointers (`prev`, `cur`, `next`): save `cur.next`, flip `cur.next = prev`, and advance both `prev` and `cur`.',
          leetcode: 'https://leetcode.com/problems/reverse-linked-list/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-6-ll-cycle',
          title: 'Linked List Cycle',
          difficulty: 'Easy',
          topic: 'Floyd Cycle Detection',
          hint: 'Advance `slow` by 1 and `fast` by 2. If `fast` hits `null`, the list terminates cleanly; if `slow === fast`, a cycle exists.',
          leetcode: 'https://leetcode.com/problems/linked-list-cycle/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-6-ll-cycle-ii',
          title: 'Linked List Cycle II',
          difficulty: 'Medium',
          topic: 'Cycle Entry',
          hint: 'After `slow` and `fast` collide, place a pointer at `head` and step both it and `slow` by 1 until they meet—that node is the cycle entry.',
          leetcode: 'https://leetcode.com/problems/linked-list-cycle-ii/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-6-palindrome-ll',
          title: 'Palindrome Linked List',
          difficulty: 'Easy',
          topic: 'Middle + Reverse',
          hint: 'Find the middle with fast/slow pointers, reverse the second half in place, compare both halves node by node, and optionally restore the list.',
          leetcode: 'https://leetcode.com/problems/palindrome-linked-list/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-6-remove-nth-end',
          title: 'Remove Nth Node From End of List',
          difficulty: 'Medium',
          topic: 'Dummy Head + Gap',
          hint: 'Attach a dummy node before `head`, advance `fast` by `n` steps, then move `slow` and `fast` together until `fast.next` is null; skip `slow.next`.',
          leetcode: 'https://leetcode.com/problems/remove-nth-node-from-end-of-list/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-6-reverse-k-group',
          title: 'Reverse Nodes in k-Group',
          difficulty: 'Hard',
          topic: 'Grouped Reversal',
          hint: 'Verify `k` nodes remain ahead before reversing that slice; connect the previous group tail to the new reversed head and advance to the next group.',
          leetcode: 'https://leetcode.com/problems/reverse-nodes-in-k-group/',
          tuf: TUF_SHEET,
        },
      ],
    },

    /* ======================== STEP 7 ======================== */
    {
      step: 7,
      slug: 'recursion',
      status: 'live',
      title: 'Recursion & Backtracking',
      tagline: 'Decision trees, Pick/Don’t-Pick subsequences, swap-based permutations, and constraint pruning (N-Queens).',
      subtopics: ['Recursion Tree', 'Subsequences (2ⁿ)', 'Combination Sum', 'Permutations (n!)', 'N-Queens Pruning'],
      viz: {
        id: 'a2z-recursion',
        defaultVariant: 'subsets',
        variants: ['subsets', 'permute', 'nqueens'],
        title: 'Backtracking Visualizer · Subsequences, Permutations & N-Queens',
      },
      explanation: `Backtracking is simply depth-first search over a **decision tree** where every step follows the same three-line rhythm: **choose → explore → undo**.

### The three classic branching shapes
- **Subsequences / Subsets (Binary Branching, O(2ⁿ)):** At index \`idx\`, either *pick* \`a[idx]\` into \`path\` and recurse, or *undo* (\`path.pop()\`) and skip it. Every leaf \`idx == n\` yields one of the \`2ⁿ\` subsequences.
- **Combinations with Constraints:** Reuse the Pick/Skip tree (or a \`for (i = start..n-1)\` loop) while tracking remaining target sum and pruning immediately when \`rem < 0\`. Sort first to skip duplicate siblings with \`if (i > start && a[i] == a[i-1]) continue\`.
- **Permutations (n-ary Branching, O(n · n!)):** Fix slot \`pos\` by swapping each remaining element \`i ∈ [pos..n-1]\` into \`a[pos]\`, recursing on \`pos + 1\`, and swapping back on return.
- **Constraint Satisfaction (N-Queens):** Place one queen per row. Track occupied columns, \`row − col\` main diagonals, and \`row + col\` anti-diagonals in O(1) lookup sets so invalid subtrees are pruned before recursing.

### Watch out for shallow copies
When recording \`path\` at a base case, always push a **copy** (\`path.slice()\`), because subsequent backtracking pops mutate the same array!`,
      problems: [
        {
          id: 'a2z-7-powx-n',
          title: 'Pow(x, n)',
          difficulty: 'Medium',
          topic: 'Binary Exponentiation',
          hint: 'Use `x^n = (x^2)^(n/2)` for even `n` and `x * x^(n-1)` for odd `n` to compute in O(log |n|) steps. Handle `n = -2^31` carefully using 64-bit math.',
          leetcode: 'https://leetcode.com/problems/powx-n/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-7-subsets',
          title: 'Subsets',
          difficulty: 'Medium',
          topic: 'Pick / Skip Tree',
          hint: 'Recurse with `(idx, path)`. At `idx == n`, push a copy of `path`; otherwise push `nums[idx]`, recurse `idx + 1`, pop, and recurse `idx + 1`.',
          leetcode: 'https://leetcode.com/problems/subsets/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-7-combination-sum',
          title: 'Combination Sum',
          difficulty: 'Medium',
          topic: 'Unbounded Pick/Skip',
          hint: 'When picking `candidates[idx]`, stay at `idx` (since reuse is allowed) and subtract its value from `target`; when skipping, move to `idx + 1`. Prune if `target < 0`.',
          leetcode: 'https://leetcode.com/problems/combination-sum/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-7-permutations',
          title: 'Permutations',
          difficulty: 'Medium',
          topic: 'Swap Backtracking',
          hint: 'At index `pos`, loop `i` from `pos` to `n - 1`: swap `nums[pos]` and `nums[i]`, recurse on `pos + 1`, and swap back to restore state.',
          leetcode: 'https://leetcode.com/problems/permutations/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-7-palindrome-partitioning',
          title: 'Palindrome Partitioning',
          difficulty: 'Medium',
          topic: 'String Backtracking',
          hint: 'From index `start`, try every end index `end >= start` where `s[start..end]` is a palindrome; push that substring, recurse from `end + 1`, then pop.',
          leetcode: 'https://leetcode.com/problems/palindrome-partitioning/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-7-n-queens',
          title: 'N-Queens',
          difficulty: 'Hard',
          topic: 'Constraint Pruning',
          hint: 'Place one queen per row and check safety in O(1) using three boolean arrays/sets: `col[c]`, `diag1[r - c]`, and `diag2[r + c]`.',
          leetcode: 'https://leetcode.com/problems/n-queens/',
          tuf: TUF_SHEET,
        },
      ],
    },

    /* ======================== STEP 8 ======================== */
    {
      step: 8,
      slug: 'bit-manipulation',
      status: 'live',
      title: 'Bit Manipulation',
      tagline: 'Bitmasks, clearing the lowest set bit, power-of-two checks, and O(1)-space XOR cancellation.',
      subtopics: ['Bitwise Operators', 'Check / Set / Clear Bit', 'Power of 2 Trick', 'Kernighan Popcount', 'XOR Single Number'],
      viz: {
        id: 'a2z-bits',
        defaultVariant: 'xor',
        variants: ['xor', 'pow2', 'countbits'],
        title: 'Bit Manipulation Visualizer · XOR Single, Power of 2 & Popcount',
      },
      explanation: `Bitwise operators act on every bit position in parallel in a single CPU instruction. Mastering six tiny identities solves a wide family of O(1)-space problems cleanly.

### Essential bit identities
- **Check i-th bit:** \`(n & (1 << i)) != 0\` (or \`(n >> i) & 1\`).
- **Set / Clear / Toggle i-th bit:** \`n | (1 << i)\`, \`n & ~(1 << i)\`, \`n ^ (1 << i)\`.
- **Clear the lowest set bit:** \`n & (n − 1)\`. Subtracting 1 flips the rightmost \`1\` to \`0\` and all trailing \`0\`s to \`1\`, so ANDing zeroes out that single bit.
- **Power of 2 test:** A positive integer is a power of 2 iff it has **exactly one** \`1\`-bit, which holds iff \`n > 0 && (n & (n − 1)) == 0\`.
- **Brian Kernighan’s popcount:** Repeating \`n = n & (n − 1)\` until \`n == 0\` runs only once per \`1\`-bit instead of 32 times.
- **XOR cancellation:** Because \`a ^ a == 0\`, \`a ^ 0 == a\`, and XOR is commutative and associative, XORing an array where every value appears twice except one leaves the single unpaired number in **O(n) time, O(1) space**.

| Expression | Meaning | Complexity |
|---|---|---|
| \`n & 1\` | Odd / even check | O(1) |
| \`n & (n - 1)\` | Remove lowest set bit | O(1) |
| \`n & -n\` | Isolate lowest set bit | O(1) |
| \`a ^ b\` | Bits that differ between \`a\` and \`b\` | O(1) |`,
      problems: [
        {
          id: 'a2z-8-power-of-two',
          title: 'Power of Two',
          difficulty: 'Easy',
          topic: 'Bit Trick',
          hint: 'A power of two must be strictly positive and have exactly one set bit, so check `n > 0 && (n & (n - 1)) === 0`.',
          leetcode: 'https://leetcode.com/problems/power-of-two/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-8-number-of-1-bits',
          title: 'Number of 1 Bits',
          difficulty: 'Easy',
          topic: 'Popcount',
          hint: 'Repeatedly clear the rightmost set bit with `n = n & (n - 1)` and increment a counter until `n` reaches zero.',
          leetcode: 'https://leetcode.com/problems/number-of-1-bits/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-8-single-number',
          title: 'Single Number',
          difficulty: 'Easy',
          topic: 'XOR Cancellation',
          hint: 'XOR all elements together into an accumulator starting at `0`; every paired number cancels itself out (`x ^ x = 0`).',
          leetcode: 'https://leetcode.com/problems/single-number/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-8-min-bit-flips',
          title: 'Minimum Bit Flips to Convert Number',
          difficulty: 'Easy',
          topic: 'XOR + Popcount',
          hint: 'Compute `diff = start ^ goal` so every differing bit becomes a `1`, then count the set bits in `diff`.',
          leetcode: 'https://leetcode.com/problems/minimum-bit-flips-to-convert-number/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-8-counting-bits',
          title: 'Counting Bits',
          difficulty: 'Easy',
          topic: 'Bit DP',
          hint: 'Reuse earlier results: `bits[i] = bits[i >> 1] + (i & 1)` (or `bits[i & (i - 1)] + 1`) to fill `0..n` in O(n) total time.',
          leetcode: 'https://leetcode.com/problems/counting-bits/',
          tuf: TUF_SHEET,
        },
        {
          id: 'a2z-8-divide-two-integers',
          title: 'Divide Two Integers',
          difficulty: 'Medium',
          topic: 'Bit Shifting',
          hint: 'Repeatedly subtract the largest shifted multiple `divisor << k` that fits into the remaining dividend, accumulating `1 << k` into the quotient.',
          leetcode: 'https://leetcode.com/problems/divide-two-integers/',
          tuf: TUF_SHEET,
        },
      ],
    },

    /* ======================== STEPS 9–17 (COMING SOON) ======================== */
    {
      step: 9,
      slug: 'stack-queue',
      status: 'coming',
      title: 'Stack & Queue',
      tagline: 'Monotonic stacks, next greater element, expression evaluation, and sliding deque windows.',
      subtopics: ['Monotonic Stack', 'Infix / Postfix', 'LRU Cache', 'Sliding Maximum'],
      examModule: 3,
    },
    {
      step: 10,
      slug: 'sliding-window',
      status: 'coming',
      title: 'Sliding Window & Two Pointer',
      tagline: 'Variable-size windows, at-most-K decomposition, and longest substring without repeats.',
      subtopics: ['Fixed Window', 'Expand / Shrink', 'At Most K Trick', 'Minimum Window'],
    },
    {
      step: 11,
      slug: 'heaps',
      status: 'coming',
      title: 'Heaps',
      tagline: 'Binary heaps, priority queues, top-K selection, k-way merge, and running median.',
      subtopics: ['Min / Max Heap', 'Top-K Elements', 'Merge K Lists', 'Dual-Heap Median'],
      examModule: 5,
    },
    {
      step: 12,
      slug: 'greedy',
      status: 'coming',
      title: 'Greedy Algorithms',
      tagline: 'Interval scheduling, jump games, minimum platforms, and exchange-argument proofs.',
      subtopics: ['Activity Selection', 'Intervals', 'Jump Game', 'Huffman Intuition'],
    },
    {
      step: 13,
      slug: 'binary-trees',
      status: 'coming',
      title: 'Binary Trees',
      tagline: 'DFS/BFS traversals, diameter, LCA, views, and serialization.',
      subtopics: ['Traversals', 'Height & Diameter', 'LCA', 'Tree Construction'],
      examModule: 5,
    },
    {
      step: 14,
      slug: 'bst',
      status: 'coming',
      title: 'Binary Search Trees',
      tagline: 'BST invariants, floor/ceil, k-th smallest, validation, and BST iterator.',
      subtopics: ['Search & Insert', 'Delete Node', 'Validate BST', 'BST Iterator'],
      examModule: 5,
    },
    {
      step: 15,
      slug: 'graphs',
      status: 'coming',
      title: 'Graphs',
      tagline: 'BFS/DFS grids, topological sort, Dijkstra, Bellman-Ford, MST, and Disjoint Set Union.',
      subtopics: ['BFS & DFS', 'Topological Sort', 'Shortest Paths', 'MST & DSU'],
      examModule: 5,
    },
    {
      step: 16,
      slug: 'dp',
      status: 'coming',
      title: 'Dynamic Programming',
      tagline: '1D/2D grids, knapsack, subsequences, LIS, strings DP, and partition DP.',
      subtopics: ['Memoization → Tabulation', 'Knapsack', 'LCS & Edit Distance', 'LIS & Partition'],
    },
    {
      step: 17,
      slug: 'tries',
      status: 'coming',
      title: 'Tries',
      tagline: 'Prefix trees for dictionary search, word counts, and bitwise maximum XOR queries.',
      subtopics: ['Insert & Prefix', 'Word Search II', 'Bitwise XOR Trie'],
    },
  ];
})();
