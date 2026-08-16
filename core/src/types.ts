export interface DictionaryEntry {
  id: number;
  value: string;
  categories: string[];
  /** Presentation-only metadata; does not affect selection probability. */
  displaySensitivity?: string[];
}

export interface DictionarySource {
  id: string;
  name: string;
  url: string;
  license: string;
  commit?: string;
  configuration?: Record<string, unknown>;
  selectionRules?: unknown;
}

export interface DictionaryMetadata {
  name: string;
  version: string;
  entryCount: number;
  orderingRule: string;
  sources: DictionarySource[];
}

export interface Dictionary {
  metadata: DictionaryMetadata;
  entries: DictionaryEntry[];
}

export interface SelectionResult {
  dictionaryId: number;
  value: string;
  hash: string;
  rejectionCount: number;
}

export interface VersionManifest {
  coreVersion: string;
  dictionaryVersion: string;
  algorithmVersion: string;
}
