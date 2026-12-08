// config options
const imgCaptionOptions = {
  ignore: ['img'],
}

// Runs on the already-compiled HTML (afterEach), not on raw markdown (beforeEach).
// Docsify's own markdown compiler has already resolved relative image paths and rendered
// alt/title attributes correctly by this point, so this only needs to wrap each <img> in a
// <figure>/<figcaption> — it never touches src, so path resolution is untouched, and it never
// re-injects markdown, so there's no risk of swallowing whatever markdown follows the image.
function imgCaption(hook, vm) {
  hook.afterEach(function (html, next) {
    const imgTagReg = /<img\b[^>]*>/g;
    html = html.replace(imgTagReg, function (imgTag) {
      if (!/\bsrc="/.test(imgTag)) return imgTag;

      const altMatch = /\balt="([^"]*)"/.exec(imgTag);
      let alt = altMatch ? altMatch[1] : '';

      // A leading "wNN " in the alt text sets the figure's zoom width, e.g. "w50 My Caption".
      const sizeMatch = /^w(\d+)\s+/.exec(alt);
      let width = '100%';
      if (sizeMatch) {
        width = sizeMatch[1] + '%';
        alt = alt.slice(sizeMatch[0].length);
      }

      const styledImgTag = imgTag.replace('<img', '<img style="width:100%;"');

      if (!alt || imgCaptionOptions.ignore.includes(alt)) {
        return `<figure style="zoom:${width};">${styledImgTag}</figure>`;
      }

      return `<figure style="zoom:${width};">${styledImgTag}<figcaption>${alt}</figcaption></figure>`;
    });
    next(html);
  });
}

// imgCaption plugin options
window.$docsify.imgCaption = Object.assign(
  imgCaptionOptions,
  window.$docsify.imgCaption
);

window.$docsify.plugins = [].concat(imgCaption, window.$docsify.plugins)
