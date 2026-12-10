// Fonts and the CoinGecko mark for generated share cards. Server only.
export async function ogKit(reqUrl: string) {
  const font = (f: string) => fetch(new URL(`/fonts/${f}`, reqUrl)).then((r) => r.arrayBuffer());
  // the CoinGecko mark, inlined: the image renderer will not load from our own address
  const markRes = await fetch(new URL("/coingecko-mark.png", reqUrl));
  const mark = `data:image/png;base64,${Buffer.from(await markRes.arrayBuffer()).toString("base64")}`;
  const [display, body, bold] = await Promise.all([font("archivo-x-900.ttf"), font("anybody-600.woff"), font("anybody-800.woff")]);
  return {
    mark,
    fonts: [
      { name: "Display", data: display, weight: 400 as const },
      { name: "Anybody", data: body, weight: 600 as const },
      { name: "Anybody", data: bold, weight: 800 as const },
    ],
  };
}
