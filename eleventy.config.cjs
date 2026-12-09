const { loadActs, loadClientData } = require("./lib/content.js");
const { rich, plain } = require("./lib/rich.js");
const { addCsp } = require("./lib/csp.js");

// Edit mode is local only: `npm run edit` sets POE_EDIT=1 (see scripts/dev-edit.js and lib/edit-api.js).
const editMode = process.env.POE_EDIT === "1";

// The guide lives under this path, so other PoE 2 content can sit beside it.
const guidePath = "/campaign-guide/";

module.exports = function (eleventyConfig) {
    eleventyConfig.addPassthroughCopy("src/assets");
    eleventyConfig.ignores.add("src/assets/**");
    eleventyConfig.ignores.add("src/edit-assets/**");
    // The content files are read with fs, so Eleventy can't see them as dependencies: watch them
    // explicitly and supply the data as functions, which run again on every build.
    eleventyConfig.addWatchTarget("src/content/");
    eleventyConfig.addWatchTarget("src/assets/");
    eleventyConfig.addGlobalData("acts", () => loadActs());
    eleventyConfig.addGlobalData("clientData", () => loadClientData());
    eleventyConfig.addGlobalData("editMode", editMode);
    eleventyConfig.addGlobalData("guidePath", guidePath);
    // The pages that redirect to Act 1 (src/index.njk): the site root and the guide's own root.
    eleventyConfig.addGlobalData("redirects", ["/", guidePath]);

    eleventyConfig.addFilter("rich", rich);
    eleventyConfig.addFilter("plain", plain);

    // JSON for an inline <script type="application/json">; "<" is escaped so it can't close the tag.
    eleventyConfig.addFilter("json", function (v) {
        return JSON.stringify(v).replace(/</g, "\\u003c");
    });

    // Every page gets a Content Security Policy, in every mode, so a violation shows up while developing (ADR 0021).
    eleventyConfig.addTransform("csp", function (content) {
        return (this.page.outputPath || "").endsWith(".html") ? addCsp(content) : content;
    });

    if (editMode) {
        const api = require("./lib/edit-api.js");
        eleventyConfig.addPassthroughCopy({ "src/edit-assets": "assets" });
        eleventyConfig.addGlobalData("editRevs", () => api.revs());
        eleventyConfig.setServerOptions({ middleware: [api.middleware] });
    }

    return {
        // Edit mode builds to its own folder, so none of it can end up in the published _site.
        dir: { input: "src", output: editMode ? ".cache/edit-site" : "_site" },
        pathPrefix: process.env.PATH_PREFIX || "/",
    };
};
