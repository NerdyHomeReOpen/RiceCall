// Only a file that is a whole picture is read. An <img> also shows a picture whose end is missing, so it cannot tell.
export async function readImage(file: Blob): Promise<Uint8Array | null> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const bitmap = await createImageBitmap(new Blob([arrayBuffer]));
    bitmap.close();
    return new Uint8Array(arrayBuffer);
  } catch {
    return null;
  }
}
