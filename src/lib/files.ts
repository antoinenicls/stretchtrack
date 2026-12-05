/**
 * Donner un fichier a l'utilisateur : par la feuille de partage du telephone
 * (Enregistrer dans Fichiers, AirDrop, Messages…) quand le navigateur sait
 * partager un fichier, sinon par un telechargement.
 */

function download(content: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Liberee apres coup : sur certains navigateurs, le clic part apres ce tour.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** `cancelled` : feuille de partage refermee sans rien faire. */
export async function saveFile(content: string, filename: string, title: string): Promise<'saved' | 'cancelled'> {
  const file = new File([content], filename, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'saved';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  download(content, filename);
  return 'saved';
}
