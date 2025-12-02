
// Without log files

/* 
//fetching slow with updated changes

const express = require("express");
const puppeteer = require("puppeteer");
const path = require("path");
const cors = require("cors");
const fetch = require("node-fetch");
const PDFDocument = require("pdfkit");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/public", express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));

// -----------------------------
// Classification Function
// -----------------------------
function classifyComment(text) {
  const c = text.toLowerCase();
  const hasPeopleWord = /\bpeople\b/.test(c);
  const hasPeopleDomain = /\b(?:https?:\/\/)?(?:www\.)?people\.com\b/.test(c);

  if (
    c.includes("recommend") ||
    c.includes("what are the") ||
    c.includes("which product") ||
    c.includes("can you suggest") ||
    c.includes("release the epstein files") ||
    c.includes("spam") ||
    c.includes("error") ||
    c.includes("mistake") ||
    c.includes("fake botox") ||
    c.includes("typo") ||
    c.includes("help") ||
    c.includes("guide") ||
    c.includes("support") ||
    c.includes("@people") ||
    c.includes("stupid") ||
    c.includes("rethink") ||
    c.includes("throw") ||
    hasPeopleWord ||
    hasPeopleDomain ||
    c.endsWith("?")
  )
    return "Does Warrant";

  return "Does Not Warrant";
}

// Helper delay
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// -----------------------------
// Scrape One Article
// -----------------------------
async function scrapeOne(page, url) {
  try {

    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });

    // Step 1: Page not found
    const notFound = await page.$("h2.mntl-not-found-content__heading.text-headline-400");
    if (notFound) {
      return {
        url,
        commentCount: 0,
        comments: [{ comment: "Page Not Found", classification: "Page Not Found" }],
      };
    }

    // Step 2: Get comment count
    let commentCount = 0;
    const commentNumber = await page
      .$eval(".comment-counter__number", (el) => el.innerText.trim())
      .catch(() => null);
    if (commentNumber && /^\d+$/.test(commentNumber)) commentCount = parseInt(commentNumber, 10);

    // Step 3: Comment link check
    const commentLink = await page.$(".mntl-comment-counter__link");
    if (!commentLink) {
      return {
        url,
        commentCount,
        comments: [{ comment: "No comments", classification: "No comments" }],
      };
    }

    const linkText = await page.evaluate((el) => el.innerText.trim(), commentLink);
    if (linkText.toLowerCase() === "leave a comment") {
      return {
        url,
        commentCount,
        comments: [{ comment: "No comments", classification: "No comments" }],
      };
    }

    // Step 4: Click and dynamically wait for comments (up to 10s max)
    await commentLink.click();
    try {
      await page.waitForSelector(
        "div.vf-content-text.vf-comment__content-editor, div.vf-comment__content",
        { timeout: 9400 }
      );
    } catch {
      return {
        url,
        commentCount,
        comments: [{ comment: "No comments", classification: "No comments" }],
      };
    }

    // Step 5: Load more comments if button exists (smart version)
    let prevCount = 0;
    let stableRounds = 0;

    while (stableRounds < 2) {
      const loadMoreBtn = await page.$("button.vf-load-more__button");
      if (loadMoreBtn) {
        await loadMoreBtn.click();
        await new Promise((resolve) => setTimeout(resolve, 1500));

        const newCount = await page.$$eval(
          "div.vf-content-text.vf-comment__content-editor, div.vf-comment__content",
          (nodes) => nodes.length
        );
        if (newCount === prevCount) stableRounds++;
        else {
          prevCount = newCount;
          stableRounds = 0;
        }
      } else break;
    }

    // Step 6A: Click "Show older replies" safely if present
    let hasOlderReplies = true;
    while (hasOlderReplies) {
      const olderReplySpans = await page.$$("span.vf-label.vf-label-upper");
      let clicked = false;

      for (const span of olderReplySpans) {
        const text = await page.evaluate((el) => el.innerText.trim().toLowerCase(), span);

        if (text === "show older replies") {
          try {
            // Scroll into view first
            await span.evaluate((el) =>
              el.scrollIntoView({ block: "center", inline: "center" })
            );

            // Ensure visible
            const isVisible = await page.evaluate((el) => {
              const style = window.getComputedStyle(el);
              return (
                style &&
                style.display !== "none" &&
                style.visibility !== "hidden" &&
                el.offsetParent !== null
              );
            }, span);

            if (isVisible) {
              // Try click safely
              await span.click().catch(() => null);
              // Fallback JS click
              await page.evaluate((el) => el.click(), span);
              await delay(1200);
              clicked = true;
            }
          } catch (err) {
            console.log("âš ï¸ Could not click 'Show older replies':", err.message);
          }
        }
      }

      if (!clicked) hasOlderReplies = false; // stop when nothing more to click
    }

    // Step 7: Extract comments (includes replies)
    const comments = await page.$$eval(
      "div.vf-content-text.vf-comment__content-editor, div.vf-comment__content",
      (ps) => ps.map((p) => p.innerText.trim()).filter(Boolean)
    );

    if (comments.length > 0) {
      return {
        url,
        commentCount,
        comments: comments.map((comment) => ({
          comment,
          classification: classifyComment(comment),
        })),
      };
    } else {
      return {
        url,
        commentCount,
        comments: [{ comment: "No comments", classification: "No comments" }],
      };
    }
  } catch (err) {
    return {
      url,
      commentCount: 0,
      comments: [{ comment: `Error: ${err.message}`, classification: "Error" }],
    };
  }
}

// -----------------------------
// SSE Streaming Endpoint
// -----------------------------
app.get("/progress-comments", async (req, res) => {
  const urls = req.query.urls ? req.query.urls.split(",") : [];
  if (!urls.length) return res.status(400).end("No URLs provided");

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let browser, page;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    page = await browser.newPage();

    let count = 0;
    for (const url of urls) {
      count++;
      const result = await scrapeOne(page, url);
      res.write(`data: ${JSON.stringify({ progress: count, total: urls.length, result })}\n\n`);
    }
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
  } finally {
    if (page) await page.close();
    if (browser) await browser.close();
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  }
});

// -----------------------------
// PDF Export (Only warranted URLs, 2-column layout)
// -----------------------------
app.post("/export-pdf", (req, res) => {
  const { results, mode } = req.body;
  const warrantedUrls = results.map((r) => r.url);

  if (!warrantedUrls.length) {
    return res.status(400).send("No warranted URLs to export");
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    mode === "download"
      ? "attachment; filename=warranted-urls.pdf"
      : "inline; filename=warranted-urls.pdf"
  );

  const doc = new PDFDocument({ margin: 50 });
  doc.pipe(res);

  // Title
  doc.fontSize(18).text("Warranted URLs Report", { align: "center" });
  doc.moveDown(2);

  // Header row
  const startX = 50;
  const siWidth = 60;
  const linkWidth = 450;
  const headerHeight = 22;
  const headerY = doc.y;

  doc.fontSize(12).fillColor("white");
  doc.rect(startX, headerY, siWidth + linkWidth, headerHeight).fill("#009ed8").stroke();
  const textY = headerY + (headerHeight - 12) / 2 - 2;
  doc.text("SI.No", startX + 5, textY, { width: siWidth - 10, align: "center" });
  doc.text("URL", startX + siWidth + 10, textY, { width: linkWidth - 10, align: "left" });
  doc.moveDown(1.5);

  // Table rows
  doc.fontSize(11).fillColor("black");
  warrantedUrls.forEach((url, i) => {
    const y = doc.y;
    const bgColor = "#ffffff";

    // row background
    doc.rect(startX, y - 2, siWidth + linkWidth, 20).fill(bgColor).stroke();

    // SI.No
    doc.fillColor("black").text(i + 1, startX + 5, y + 3, {
      width: siWidth - 10,
      align: "center",
    });

    // URL (black text, clickable, no blue highlight)
    doc.fillColor("black").text(url, startX + siWidth + 10, y + 3, {
      width: linkWidth - 10,
      underline: false,
    });
    const linkWidthActual = doc.widthOfString(url, { width: linkWidth - 10 });
    const linkHeight = 12;
    doc.link(startX + siWidth + 10, y + 3, linkWidthActual, linkHeight, url);

    doc.moveDown(1.2);
  });

  doc.end();
});

// -----------------------------
// Proxy (Fix CORS)
// -----------------------------
app.use("/proxy", async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) return res.status(400).send("Missing url param");

  try {
    const response = await fetch(targetUrl);
    res.set("Content-Type", response.headers.get("content-type") || "application/json");
    const text = await response.text();
    res.send(text);
  } catch (err) {
    res.status(500).send("Proxy error: " + err.message);
  }
});

// -----------------------------
// Start Server
// -----------------------------
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));

*/


// With log files 

const express = require("express");
const puppeteer = require("puppeteer");
const path = require("path");
const cors = require("cors");
const fetch = require("node-fetch");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const os = require("os");
const { Parser } = require("json2csv");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/public", express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));

// -----------------------------
// Classification Function
// -----------------------------
function classifyComment(text) {
  const c = text.toLowerCase();
  const hasPeopleWord = /\bpeople\b/.test(c);
  const hasPeopleDomain = /\b(?:https?:\/\/)?(?:www\.)?people\.com\b/.test(c);

  if (
    c.includes("recommend") ||
    c.includes("what are the") ||
    c.includes("which product") ||
    c.includes("can you suggest") ||
    c.includes("release the epstein files") ||
    c.includes("spam") ||
    c.includes("error") ||
    c.includes("mistake") ||
    c.includes("fake botox") ||
    c.includes("typo") ||
    c.includes("help") ||
    c.includes("guide") ||
    c.includes("support") ||
    c.includes("@people") ||
    c.includes("stupid") ||
    c.includes("rethink") ||
    c.includes("throw") ||
    hasPeopleWord ||
    hasPeopleDomain ||
    c.endsWith("?")
  )
    return "Does Warrant";

  return "Does Not Warrant";
}

// -----------------------------
// Helper Delay
// -----------------------------
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// -----------------------------
// Log CPU & Memory Usage
// -----------------------------
function logSystemUsage() {
  const mem = process.memoryUsage();
  const cpu = os.cpus();

  console.log("=== System Resource Usage ===");
  console.log(
    `Memory (RSS/HeapUsed/HeapTotal) MB: ${(mem.rss / 1024 / 1024).toFixed(
      2
    )}/${(mem.heapUsed / 1024 / 1024).toFixed(2)}/${(
      mem.heapTotal /
      1024 /
      1024
    ).toFixed(2)}`
  );
  console.log(`CPU Count: ${cpu.length}`);
  console.log("=============================");
}

// -----------------------------
// Scrape One Article
// -----------------------------
async function scrapeOne(page, url) {
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });

    const notFound = await page.$(
      "h2.mntl-not-found-content__heading.text-headline-400"
    );
    if (notFound) {
      console.log(`Page Not Found: ${url}`);
      return {
        url,
        commentCount: 0,
        comments: [
          { comment: "Page Not Found", classification: "Page Not Found" },
        ],
      };
    }

    let commentCount = 0;
    const commentNumber = await page
      .$eval(".comment-counter__number", (el) => el.innerText.trim())
      .catch(() => null);
    if (commentNumber && /^\d+$/.test(commentNumber))
      commentCount = parseInt(commentNumber, 10);

    const commentLink = await page.$(".mntl-comment-counter__link");
    if (!commentLink) {
      console.log(`No comments found: ${url}`);
      return {
        url,
        commentCount,
        comments: [{ comment: "No comments", classification: "No comments" }],
      };
    }

    const linkText = await page.evaluate(
      (el) => el.innerText.trim(),
      commentLink
    );
    if (linkText.toLowerCase() === "leave a comment") {
      console.log(`No comments link text: ${url}`);
      return {
        url,
        commentCount,
        comments: [{ comment: "No comments", classification: "No comments" }],
      };
    }

    await commentLink.click();
    try {
      await page.waitForSelector(
        "div.vf-content-text.vf-comment__content-editor, div.vf-comment__content",
        { timeout: 9500 }
      );
    } catch {
      return {
        url,
        commentCount,
        comments: [{ comment: "No comments", classification: "No comments" }],
      };
    }

    let prevCount = 0;
    let stableRounds = 0;
    while (stableRounds < 2) {
      const loadMoreBtn = await page.$("button.vf-load-more__button");
      if (loadMoreBtn) {
        await loadMoreBtn.click();
        await delay(1500);

        const newCount = await page.$$eval(
          "div.vf-content-text.vf-comment__content-editor, div.vf-comment__content",
          (nodes) => nodes.length
        );
        if (newCount === prevCount) stableRounds++;
        else {
          prevCount = newCount;
          stableRounds = 0;
        }
      } else break;
    }

    let hasOlderReplies = true;
    while (hasOlderReplies) {
      const olderReplySpans = await page.$$(
        "span.vf-label.vf-label-upper"
      );
      let clicked = false;
      for (const span of olderReplySpans) {
        const text = await page.evaluate(
          (el) => el.innerText.trim().toLowerCase(),
          span
        );
        if (text === "show older replies") {
          try {
            await span.evaluate((el) =>
              el.scrollIntoView({ block: "center", inline: "center" })
            );

            const isVisible = await page.evaluate((el) => {
              const style = window.getComputedStyle(el);
              return (
                style &&
                style.display !== "none" &&
                style.visibility !== "hidden" &&
                el.offsetParent !== null
              );
            }, span);

            if (isVisible) {
              await span.click().catch(() => null);
              await page.evaluate((el) => el.click(), span);
              await delay(1200);
              clicked = true;
            }
          } catch (err) {
            console.log(
              "⚠ Could not click 'Show older replies':",
              err.message
            );
          }
        }
      }
      if (!clicked) hasOlderReplies = false;
    }

    const comments = await page.$$eval(
      "div.vf-content-text.vf-comment__content-editor, div.vf-comment__content",
      (ps) => ps.map((p) => p.innerText.trim()).filter(Boolean)
    );

    if (comments.length > 0) {
      console.log(`Scraped ${comments.length} comments: ${url}`);
      return {
        url,
        commentCount,
        comments: comments.map((comment) => ({
          comment,
          classification: classifyComment(comment),
        })),
      };
    } else {
      console.log(`No comments extracted: ${url}`);
      return {
        url,
        commentCount,
        comments: [{ comment: "No comments", classification: "No comments" }],
      };
    }
  } catch (err) {
    console.log(`Error scraping ${url}: ${err.message}`);
    return {
      url,
      commentCount: 0,
      comments: [
        { comment: `Error: ${err.message}`, classification: "Error" },
      ],
    };
  }
}

// -----------------------------
// SSE Endpoint
// -----------------------------
app.get("/progress-comments", async (req, res) => {
  const urls = req.query.urls ? req.query.urls.split(",") : [];
  if (!urls.length) return res.status(400).end("No URLs provided");

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let browser, page;
  const results = [];
  const failedUrls = [];

  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    page = await browser.newPage();

    let count = 0;
        for (const url of urls) {
      count++;
      const result = await scrapeOne(page, url);
      results.push(result);

      // Log after scraping, not before
      logSystemUsage();

      // Log failed URLs
      if (result.comments[0].classification === "Error") failedUrls.push(url);

      res.write(`data: ${JSON.stringify({ progress: count, total: urls.length, result })}\n\n`);
    }


    const flatData = results.flatMap((r) =>
      r.comments.map((c) => ({
        url: r.url,
        comment: c.comment,
        classification: c.classification,
      }))
    );
    const csv = new Parser().parse(flatData);
    fs.writeFileSync("comments.csv", csv);

    if (failedUrls.length)
      fs.writeFileSync("failed.json", JSON.stringify(failedUrls, null, 2));

  } catch (err) {
    console.log("SSE Error:", err.message);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
  } finally {
    // ⭐ FIX ADDED — ensure last logs flush before closing SSE
    await new Promise((resolve) => setTimeout(resolve, 200));

    if (page) await page.close();
    if (browser) await browser.close();

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  }
});

// -----------------------------
// PDF Export
// -----------------------------
app.post("/export-pdf", (req, res) => {
  const { results, mode } = req.body;
  const warrantedUrls = results.map((r) => r.url);

  if (!warrantedUrls.length)
    return res.status(400).send("No warranted URLs to export");

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    mode === "download"
      ? "attachment; filename=warranted-urls.pdf"
      : "inline; filename=warranted-urls.pdf"
  );

  const doc = new PDFDocument({ margin: 50 });
  doc.pipe(res);

  doc.fontSize(18).text("Warranted URLs Report", {
    align: "center",
  });
  doc.moveDown(2);

  const startX = 50;
  const siWidth = 60;
  const linkWidth = 450;
  const headerHeight = 22;
  const headerY = doc.y;

  doc.fontSize(12).fillColor("white");
  doc.rect(startX, headerY, siWidth + linkWidth, headerHeight)
    .fill("#009ed8")
    .stroke();
  const textY = headerY + (headerHeight - 12) / 2 - 2;
  doc.text("SI.No", startX + 5, textY, {
    width: siWidth - 10,
    align: "center",
  });
  doc.text("URL", startX + siWidth + 10, textY, {
    width: linkWidth - 10,
    align: "left",
  });
  doc.moveDown(1.5);

  doc.fontSize(11).fillColor("black");
  warrantedUrls.forEach((url, i) => {
    const y = doc.y;
    doc.rect(startX, y - 2, siWidth + linkWidth, 20)
      .fill("#ffffff")
      .stroke();
    doc.fillColor("black").text(i + 1, startX + 5, y + 3, {
      width: siWidth - 10,
      align: "center",
    });
    doc.fillColor("black").text(url, startX + siWidth + 10, y + 3, {
      width: linkWidth - 10,
      underline: false,
    });
    const linkWidthActual = doc.widthOfString(url, {
      width: linkWidth - 10,
    });
    doc.link(
      startX + siWidth + 10,
      y + 3,
      linkWidthActual,
      12,
      url
    );
    doc.moveDown(1.2);
  });

  doc.end();
});

// -----------------------------
// Proxy (Fix CORS)
// -----------------------------
app.use("/proxy", async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) return res.status(400).send("Missing url param");

  try {
    const response = await fetch(targetUrl);
    res.set(
      "Content-Type",
      response.headers.get("content-type") || "application/json"
    );
    const text = await response.text();
    res.send(text);
  } catch (err) {
    res.status(500).send("Proxy error: " + err.message);
  }
});

// -----------------------------
// Start Server
// -----------------------------
const PORT = process.env.PORT || 8080;
app.listen(PORT, () =>
  console.log(`Server running at http://localhost:${PORT}`)
);
