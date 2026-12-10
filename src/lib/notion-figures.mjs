const numberedCaption = /^(?:그림|사진|도표)\s*\d+[.:)](?:\s|$)/u;

function textContent(node) {
  return node.type === "text" ? node.value : (node.children ?? []).map(textContent).join("");
}

// Notion exports an image and its author-written caption as adjacent paragraphs,
// or puts that caption in the image description. Keep links and inline code in captions.
export function notionFigures() {
  return (tree) => {
    const nodes = tree.children;
    for (let i = 0; i < nodes.length; i++) {
      const paragraph = nodes[i];
      if (paragraph.tagName !== "p" || paragraph.children.length !== 1) continue;
      const image = paragraph.children[0];
      if (image.tagName !== "img" || !image.properties.src?.startsWith("/images/notion/")) continue;

      let next = i + 1;
      while (nodes[next]?.type === "text" && !nodes[next].value.trim()) next++;
      const following = nodes[next];
      const captionText = following?.tagName === "p" ? textContent(following).trim() : "";
      let caption;
      if (numberedCaption.test(captionText)) {
        caption = following.children;
        nodes.splice(i + 1, next - i);
      } else if (numberedCaption.test(image.properties.alt ?? "")) {
        caption = [{ type: "text", value: image.properties.alt }];
      } else {
        continue;
      }

      image.properties.loading ??= "lazy";
      image.properties.decoding ??= "async";
      const number = numberedCaption.exec(captionText || "") ?? numberedCaption.exec(image.properties.alt);
      nodes[i] = {
        type: "element",
        tagName: "figure",
        properties: { className: ["notion-figure"] },
        children: [
          { type: "element", tagName: "a", properties: {
            href: image.properties.src, ariaLabel: number[0].replace(/[.:)]\s*$/u, "") + " 크게 보기",
          }, children: [image] },
          { type: "element", tagName: "figcaption", properties: {}, children: caption },
        ],
      };
    }
  };
}
