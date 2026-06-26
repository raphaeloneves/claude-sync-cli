export interface SyncFile {
  path: string;    // portable, machine-agnostic path used as the storage key
  content: string;
}

export interface SyncProvider {
  push(files: SyncFile[]): Promise<void>;
  pull(): Promise<SyncFile[]>;
}
