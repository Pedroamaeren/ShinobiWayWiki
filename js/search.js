document.addEventListener("DOMContentLoaded", async () => {
    const input = document.getElementById("site-search");
    const results = document.getElementById("search-results");

    if (!input || !results) return;

    let pages = [];

    function formatName(text) {
        return text
            .toLowerCase()
            .replace(/\b\w/g, letter => letter.toUpperCase());
    }

    try {
        const sitemapResponse = await fetch("/sitemap.xml");

        if (!sitemapResponse.ok) {
            throw new Error("Could not load sitemap.xml");
        }

        const sitemapText = await sitemapResponse.text();
        const sitemap = new DOMParser().parseFromString(
            sitemapText,
            "application/xml"
        );

        if (sitemap.querySelector("parsererror")) {
            throw new Error("Invalid sitemap.xml");
        }

        const urls = [
            ...new Set(
                [...sitemap.querySelectorAll("loc")]
                    .map(loc => {
                        try {
                            const url = new URL(
                                loc.textContent.trim(),
                                location.href
                            );

                            return new URL(
                                url.pathname,
                                location.origin
                            ).href;
                        } catch {
                            return null;
                        }
                    })
                    .filter(url =>
                        url &&
                        /\.html?$/i.test(new URL(url).pathname)
                    )
            )
        ];

        const pageData = await Promise.all(
            urls.map(async url => {
                try {
                    const response = await fetch(url);
                    if (!response.ok) return null;

                    const doc = new DOMParser().parseFromString(
                        await response.text(),
                        "text/html"
                    );

                    const filename = decodeURIComponent(
                        new URL(url).pathname
                            .split("/")
                            .pop()
                            .replace(/\.html?$/i, "")
                            .replace(/[-_]/g, " ")
                    );

                    const rawName =
                        doc.querySelector("h1")?.textContent.trim() ||
                        doc.title
                            .replace(/\s*[-|]\s*ShinobiWay Wiki/i, "")
                            .trim() ||
                        filename;

                    return {
                        name: formatName(rawName),
                        url
                    };
                } catch {
                    return null;
                }
            })
        );

        pages = pageData.filter(Boolean);

    } catch (error) {
        console.error("Wiki search error:", error);
    }

    input.addEventListener("input", () => {
        const query = input.value.trim().toLowerCase();
        results.replaceChildren();

        if (!query) {
            results.style.display = "none";
            return;
        }

        // Pesquisa somente pelo nome exibido, nunca pelo nome do arquivo.
        const matches = pages.filter(page =>
            page.name.toLowerCase().startsWith(query)
        );

        matches.forEach(page => {
            const link = document.createElement("a");
            link.href = page.url;
            link.textContent = page.name;
            results.appendChild(link);
        });

        if (!matches.length) {
            const empty = document.createElement("p");
            empty.textContent = pages.length
                ? "No results found."
                : "Could not load wiki pages.";
            results.appendChild(empty);
        }

        results.style.display = "block";
    });

    document.addEventListener("click", event => {
        if (
            !input.contains(event.target) &&
            !results.contains(event.target)
        ) {
            results.style.display = "none";
        }
    });
});