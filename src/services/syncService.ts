/** Fake server request. Swap this module for a real API without changing the UI. */
export async function syncVisit(simulateOffline: boolean): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, 650));
  if (simulateOffline) throw new Error('Offline mode is enabled');
  // Deliberately unreliable so the retry flow is easy to try in a demo.
  if (Math.random() < 0.4) throw new Error('Simulated network failure');
}
