import { BLUEPRINT_LIMITS, type DuplicateStatus, type PoemFingerprint, type PoemSubmission } from '../types/poetry';

export function fnv1aHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function normalizeLine(line: string): string {
  return line
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePoemText(text: string): string {
  return text
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter((l) => l.length > 0)
    .join('\n');
}

export function tokenizeWords(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned ? cleaned.split(' ') : [];
}

export interface ExtractedFingerprint {
  normalizedHash: string;
  lineHashes: string[];
  shingleHashes: string[];
  wordCount: number;
  lineCount: number;
}

export function extractPoemFingerprint(content: string): ExtractedFingerprint {
  const rawLines = content.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  const normalizedLines = rawLines.map(normalizeLine).filter((l) => l.length > 0);
  const normalizedFull = normalizedLines.join('\n');
  const words = tokenizeWords(content);

  const lineHashSet = new Set<string>();
  for (const line of normalizedLines) {
    if (line.length >= 6) {
      lineHashSet.add(fnv1aHash(line));
    }
    if (lineHashSet.size >= BLUEPRINT_LIMITS.lineHashesMax) break;
  }

  const shingleSet = new Set<string>();
  if (words.length >= 3) {
    for (let i = 0; i <= words.length - 3; i += 1) {
      const shingle = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
      shingleSet.add(fnv1aHash(shingle));
      if (shingleSet.size >= BLUEPRINT_LIMITS.shingleHashesMax) break;
    }
  } else if (words.length > 0) {
    shingleSet.add(fnv1aHash(words.join(' ')));
  }

  return {
    normalizedHash: fnv1aHash(normalizedFull || content.trim().toLowerCase()),
    lineHashes: Array.from(lineHashSet).slice(0, BLUEPRINT_LIMITS.lineHashesMax),
    shingleHashes: Array.from(shingleSet).slice(0, BLUEPRINT_LIMITS.shingleHashesMax),
    wordCount: Math.max(1, words.length),
    lineCount: Math.max(1, rawLines.length),
  };
}

function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function overlapContainment(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const minSize = Math.min(setA.size, setB.size);
  return minSize === 0 ? 0 : intersection / minSize;
}

export interface DuplicateCheckResult {
  duplicateStatus: DuplicateStatus;
  similarityScore: number;
  matchedPoemId: string;
  matchedTitle: string;
  matchedAuthorName: string;
}

export function classifySimilarity(score: number): DuplicateStatus {
  if (score >= 75) return 'duplikat';
  if (score >= 40) return 'mirip';
  return 'unik';
}

export function checkAgainstFingerprints(
  content: string,
  fingerprints: PoemFingerprint[],
  knownPoems: PoemSubmission[] = [],
  excludePoemId?: string
): DuplicateCheckResult {
  const fp = extractPoemFingerprint(content);
  const poemMap = new Map(knownPoems.map((p) => [p.poemId, p]));

  let bestScore = 0;
  let bestPoemId = '';

  for (const existing of fingerprints) {
    if (excludePoemId && existing.poemId === excludePoemId) continue;

    if (existing.normalizedHash === fp.normalizedHash) {
      bestScore = 100;
      bestPoemId = existing.poemId;
      break;
    }

    const lineJaccard = jaccardSimilarity(fp.lineHashes, existing.lineHashes);
    const shingleJaccard = jaccardSimilarity(fp.shingleHashes, existing.shingleHashes);
    const shingleContain = overlapContainment(fp.shingleHashes, existing.shingleHashes);

    const blended = Math.round(
      Math.max(
        lineJaccard * 100,
        shingleJaccard * 100,
        shingleContain * 85
      )
    );

    if (blended > bestScore) {
      bestScore = Math.min(100, blended);
      bestPoemId = existing.poemId;
    }
  }

  const matched = bestPoemId ? poemMap.get(bestPoemId) : undefined;
  const duplicateStatus = classifySimilarity(bestScore);

  return {
    duplicateStatus,
    similarityScore: bestScore,
    matchedPoemId: bestScore >= 40 ? bestPoemId : '',
    matchedTitle: bestScore >= 40 && matched ? matched.title : '',
    matchedAuthorName: bestScore >= 40 && matched ? matched.authorName : '',
  };
}

export interface DetailedPoemComparison {
  similarityScore: number;
  duplicateStatus: DuplicateStatus;
  matchedLinesA: Set<number>;
  matchedLinesB: Set<number>;
  sharedShinglesCount: number;
}

export function comparePoemsDetailed(contentA: string, contentB: string): DetailedPoemComparison {
  const fpA = extractPoemFingerprint(contentA);
  const fpB = extractPoemFingerprint(contentB);

  const linesA = contentA.split(/\r?\n/);
  const linesB = contentB.split(/\r?\n/);

  const normBMap = new Map<string, number[]>();
  linesB.forEach((line, idx) => {
    const norm = normalizeLine(line);
    if (norm.length >= 6) {
      const list = normBMap.get(norm) || [];
      list.push(idx);
      normBMap.set(norm, list);
    }
  });

  const matchedLinesA = new Set<number>();
  const matchedLinesB = new Set<number>();

  linesA.forEach((line, idxA) => {
    const norm = normalizeLine(line);
    const matches = normBMap.get(norm);
    if (matches && matches.length > 0) {
      matchedLinesA.add(idxA);
      matches.forEach((idxB) => matchedLinesB.add(idxB));
    }
  });

  const setShingleA = new Set(fpA.shingleHashes);
  let sharedShinglesCount = 0;
  for (const h of fpB.shingleHashes) {
    if (setShingleA.has(h)) sharedShinglesCount += 1;
  }

  let similarityScore = 0;
  if (fpA.normalizedHash === fpB.normalizedHash) {
    similarityScore = 100;
  } else {
    const lineJaccard = jaccardSimilarity(fpA.lineHashes, fpB.lineHashes);
    const shingleJaccard = jaccardSimilarity(fpA.shingleHashes, fpB.shingleHashes);
    const shingleContain = overlapContainment(fpA.shingleHashes, fpB.shingleHashes);
    similarityScore = Math.min(
      100,
      Math.round(Math.max(lineJaccard * 100, shingleJaccard * 100, shingleContain * 85))
    );
  }

  return {
    similarityScore,
    duplicateStatus: classifySimilarity(similarityScore),
    matchedLinesA,
    matchedLinesB,
    sharedShinglesCount,
  };
}
