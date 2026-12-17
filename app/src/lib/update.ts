interface Update { download(): Promise<void>; install(): Promise<void> }
interface Backend { stop(): Promise<void>; start(): Promise<void> }

/** A broken extractor or AI error must not hide the release that may fix it; a lost backend comes first. */
export function showUpdate(version: string | null, busy: boolean, offline: boolean): boolean {
  return version !== null && (busy || !offline); // installing stops the backend itself
}

export async function installUpdate(update: Update, backend: Backend): Promise<void> {
  await update.download(); // the app keeps working while this runs, and if it fails
  await backend.stop(); // on Windows a running backend keeps its file locked
  try {
    await update.install();
  } catch (e) {
    await backend.start().catch(() => {/* empty */}); // the install error is the one to show
    throw e;
  }
}
