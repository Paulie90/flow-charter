/** Adds the stylesheet of the library to the page and resolves when it applies. */
export async function loadStyles(): Promise<void> {
  const stylesheet = document.createElement("link");

  stylesheet.rel = "stylesheet";
  stylesheet.href = new URL("../../src/style.css", import.meta.url).href;

  await new Promise((resolve, reject) => {
    stylesheet.addEventListener("load", resolve);
    stylesheet.addEventListener("error", reject);
    document.head.append(stylesheet);
  });
}
