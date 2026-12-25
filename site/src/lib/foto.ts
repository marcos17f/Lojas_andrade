// As fotos ficam no banco (Neon tem limite de espaço): foto de celular de 3–5 MB vira JPEG de ~300 KB antes de subir.
const LADO_MAX = 1600;
const QUALIDADE = 0.8;
const PEQUENA = 400_000;

/** Reduz imagens grandes para JPEG de até 1600 px; PDF, GIF, imagem pequena ou formato que o navegador não abre seguem como vieram. */
export async function reduzirFoto(arquivo: File): Promise<File> {
  if (!arquivo.type.startsWith("image/") || arquivo.type === "image/gif" || arquivo.size < PEQUENA) return arquivo;
  try {
    const img = await createImageBitmap(arquivo);
    const escala = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
    const tela = document.createElement("canvas");
    tela.width = Math.round(img.width * escala);
    tela.height = Math.round(img.height * escala);
    const ctx = tela.getContext("2d");
    if (!ctx) return arquivo;
    // PNG com transparência: fundo branco em vez de preto no JPEG
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, tela.width, tela.height);
    ctx.drawImage(img, 0, 0, tela.width, tela.height);
    img.close();
    const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", QUALIDADE));
    if (!blob || blob.size >= arquivo.size) return arquivo;
    return new File([blob], arquivo.name.replace(/\.[^.]*$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    // ex.: HEIC no Chrome do Windows; a API confere o tipo e avisa
    return arquivo;
  }
}
