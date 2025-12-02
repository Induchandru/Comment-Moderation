// Without log files

/*

let evtSource = null;
let hasWarranted = false;       // track if any warranted comment exists
let hideMode = false;           // track toggle state
let hasNoCommentOr404 = false;  // track if any row is No comments / 404

// Utility: control buttons visibility based on flags
function updateButtonsVisibility() {
  const pdfButtons = document.getElementById("pdfButtons");
  const toggleBtn  = document.getElementById("toggleHideBtn");

  // Show the container if either: warranted exists (to show exports) OR we have NoComments/404 (to show toggle)
  const shouldShowContainer = hasWarranted || hasNoCommentOr404;
  pdfButtons.style.display = shouldShowContainer ? "flex" : "none";

  // Toggle button: visible only if there's at least one No Comments / 404
  toggleBtn.style.display = hasNoCommentOr404 ? "inline-block" : "none";

  // Export buttons: only if warranted exists
  const exportBtns = Array.from(pdfButtons.querySelectorAll(".cta-btn"))
    .filter(btn => btn.id !== "toggleHideBtn");
  exportBtns.forEach(btn => {
    btn.style.display = hasWarranted ? "inline-block" : "none";
  });
}

// -----------------------------
// Fetch comments (SSE)
// -----------------------------
async function fetchComments() {
  const textarea = document.getElementById("urls");
  const urls = textarea.value.trim().split("\n").map(u => u.trim()).filter(Boolean);

  const warning   = document.getElementById("warning");
  const progress  = document.getElementById("progress");
  const tbody     = document.querySelector("#results tbody");

  // ✅ Validate input
  if (!urls.length) {
    alert("Please enter at least one URL.");
    return;
  }

  if (urls.length > 50) {
    warning.style.display = "block";
    warning.innerText = `⚠️ Too many URLs (${urls.length}). Please remove ${urls.length - 50}.`;
    textarea.style.border = "2px solid red";
    return;
  } else {
    warning.style.display = "none";
    textarea.style.border = "";
  }

  // ✅ Detect duplicates
  const seen = new Set();
  const duplicates = [];
  urls.forEach(url => (seen.has(url) ? duplicates.push(url) : seen.add(url)));
  if (duplicates.length) {
    warning.style.display = "block";
    warning.innerHTML = `
      ❌ Duplicate URL(s) detected:<br>
      ${duplicates.map(d => `<div style="color:red;">${d}</div>`).join("")}
      <br>Please remove duplicates before running.
    `;
    textarea.style.border = "2px solid red";
    return;
  }

  // ✅ Reset
  if (evtSource) evtSource.close();
  tbody.innerHTML = "";
  progress.innerText = "";
  progress.style.display = "block";
  document.getElementById("loading").style.display = "block";
  document.getElementById("time-taken").style.display = "none";
  document.getElementById("results").style.display = "none";

  hasWarranted = false;
  hideMode = false;
  hasNoCommentOr404 = false;
  updateButtonsVisibility(); // hide everything at start

  const startTime = performance.now();
  evtSource = new EventSource(`/progress-comments?urls=${encodeURIComponent(urls.join(","))}`);

  evtSource.onmessage = event => {
    const data = JSON.parse(event.data);

    if (data.error) {
      warning.style.display = "block";
      warning.innerText = "❌ Error: " + data.error;
      evtSource.close();
      evtSource = null;
      return;
    }

    if (data.done) {
      evtSource.close();
      evtSource = null;
      document.getElementById("loading").style.display = "none";
      progress.style.display = "none";
      const seconds = ((performance.now() - startTime) / 1000).toFixed(2);
      document.getElementById("time-taken").innerText = `✅ Completed in ${seconds} seconds`;
      document.getElementById("time-taken").style.display = "block";

      // Final pass to ensure the right buttons are visible
      updateButtonsVisibility();
      return;
    }

    const { progress: count, total, result } = data;
    progress.innerText = `⏳ Loading ${count} of ${total} → ${result.url}`;
    if (count === 1) document.getElementById("results").style.display = "table";
    renderResultRow(result, tbody);
  };
}

// -----------------------------
// Render one article row
// -----------------------------
function renderResultRow(result, tbody) {
  const commentsToShow = result.comments.slice(0, 5);
  const hiddenCount = result.comments.length - commentsToShow.length;

  commentsToShow.forEach((cmt, idx) => {
    const tr = document.createElement("tr");

    if (idx === 0) {
      const urlTd = document.createElement("td");
      urlTd.innerHTML =
        `<a href="${result.url}" target="_blank">${result.url}</a>` +
        (result.commentCount
          ? ` <span style="background:#009ed8;color:#fff;padding:2px 6px;border-radius:6px;font-size:12px;margin-left:6px;">💬 ${result.commentCount}</span>`
          : "");
      urlTd.rowSpan = commentsToShow.length + (hiddenCount > 0 ? 1 : 0);
      tr.appendChild(urlTd);
    }

    const commentTd = document.createElement("td");
    commentTd.innerText = cmt.comment;
    tr.appendChild(commentTd);

    const classTd = document.createElement("td");
    classTd.innerHTML = formatClassification(cmt.classification);
    tr.appendChild(classTd);

    tbody.appendChild(tr);

    // Track flags
    if (cmt.classification === "Does Warrant") hasWarranted = true;
    if (cmt.classification === "No comments" || cmt.classification === "Page Not Found") {
      hasNoCommentOr404 = true;
    }
  });

  if (hiddenCount > 0) {
    const tr = document.createElement("tr");
    const extraTd = document.createElement("td");
    extraTd.colSpan = 2;
    extraTd.style.textAlign = "center";
    extraTd.innerHTML = `<a href="${result.url}" target="_blank" style="color:#009ed8;text-decoration:none;">
      ➕ ${hiddenCount} more comments – view on article
    </a>`;
    tr.appendChild(extraTd);
    tbody.appendChild(tr);
  }

  // Update buttons as soon as we know the flags from this row
  updateButtonsVisibility();
}

// -----------------------------
// Toggle Hide/Show No Comments / 404
// -----------------------------
function toggleHiddenRows() {
  const button = document.getElementById("toggleHideBtn");
  const rows = document.querySelectorAll("#results tbody tr");
  const scrollY = window.scrollY;

  hideMode = !hideMode;
  rows.forEach(row => {
    const text = row.innerText.toLowerCase();
    if (hideMode) {
      if (text.includes("no comments") || text.includes("page not found"))
        row.style.display = "none";
    } else {
      row.style.display = "";
    }
  });

  button.innerText = hideMode
    ? "Show No Comments / 404"
    : "Hide No Comments / 404";

  window.scrollTo(0, scrollY); // keep same scroll position
}

// -----------------------------
// Classification label styling
// -----------------------------
function formatClassification(type) {
  if (type === "Does Warrant") return `<span style="color:red;font-weight:bold;">Contains Warrant</span>`;
  if (type === "Does Not Warrant") return `<span style="color:green;font-weight:bold;">Does Not Warrant</span>`;
  if (type === "No comments") return `<span style="color:gray;font-weight:bold;">No Comments</span>`;
  if (type === "Page Not Found") return `<span style="color:orange;font-weight:bold;">⚠️ Page Not Found</span>`;
  if (type === "Error") return `<span style="color:red;font-weight:bold;">❌ Error</span>`;
  return `<span style="color:black;">${type}</span>`;
}

// -----------------------------
// Reset UI
// -----------------------------
function clearData() {
  if (evtSource) {
    evtSource.close();
    evtSource = null;
  }
  const textarea = document.getElementById("urls");
  textarea.value = "";
  textarea.style.border = "";
  document.querySelector("#results tbody").innerHTML = "";
  document.getElementById("results").style.display = "none";
  document.getElementById("loading").style.display = "none";
  document.getElementById("time-taken").style.display = "none";
  document.getElementById("warning").style.display = "none";
  document.getElementById("progress").style.display = "none";
  document.getElementById("progress").innerText = "";

  hasWarranted = false;
  hideMode = false;
  hasNoCommentOr404 = false;

  updateButtonsVisibility(); // hides container and toggle
}

// -----------------------------
// Export PDF (Only warranted URLs)
// -----------------------------
async function exportPDF(mode) {
  const rows = document.querySelectorAll("#results tbody tr");
  const results = [];
  let currentUrl = null;
  let currentUrlHasWarrant = false;

  rows.forEach(row => {
    const urlCell = row.querySelector("td:first-child a");
    const classText = row.querySelector("td:last-child")?.innerText || "";
    if (urlCell) {
      currentUrl = urlCell.href;
      currentUrlHasWarrant = false;
    }
    if (classText.includes("Contains Warrant")) currentUrlHasWarrant = true;
    const nextRow = row.nextElementSibling;
    const nextIsNew = nextRow && nextRow.querySelector("td:first-child a");
    if (currentUrl && currentUrlHasWarrant && (nextIsNew || !nextRow)) {
      results.push({ url: currentUrl });
      currentUrlHasWarrant = false;
    }
  });

  if (!results.length) {
    alert("⚠️ No warranted comments found.");
    return;
  }

  const res = await fetch("/export-pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ results, mode, filter: "warrant" })
  });

  if (!res.ok) {
    const text = await res.text();
    alert("❌ PDF export failed: " + text);
    return;
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  if (mode === "view") window.open(url, "_blank");
  else {
    const a = document.createElement("a");
    a.href = url;
    a.download = "warranted-urls.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
}

// -----------------------------
// Export CSV (URLs only)
// -----------------------------
function exportCSV() {
  const rows = document.querySelectorAll("#results tbody tr");
  const warrantedUrls = [];
  let currentUrl = null;
  let currentUrlHasWarrant = false;

  rows.forEach(row => {
    const urlCell = row.querySelector("td:first-child a");
    const classText = row.querySelector("td:last-child")?.innerText || "";
    if (urlCell) {
      currentUrl = urlCell.href;
      currentUrlHasWarrant = false;
    }
    if (classText.includes("Contains Warrant")) currentUrlHasWarrant = true;
    const nextRow = row.nextElementSibling;
    const nextIsNew = nextRow && nextRow.querySelector("td:first-child a");
    if (currentUrl && currentUrlHasWarrant && (nextIsNew || !nextRow)) {
      warrantedUrls.push(currentUrl);
      currentUrlHasWarrant = false;
    }
  });

  if (!warrantedUrls.length) {
    alert("⚠️ No warranted comments found.");
    return;
  }

  const csvContent = warrantedUrls.join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = "warranted-urls.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
*/



// With Log files


let evtSource = null;
let hasWarranted = false;       // track if any warranted comment exists
let hideMode = false;           // track toggle state
let hasNoCommentOr404 = false;  // track if any row is No comments / 404

// Utility: control buttons visibility based on flags
function updateButtonsVisibility() {
  const pdfButtons = document.getElementById("pdfButtons");
  const toggleBtn  = document.getElementById("toggleHideBtn");

  const shouldShowContainer = hasWarranted || hasNoCommentOr404;
  pdfButtons.style.display = shouldShowContainer ? "flex" : "none";

  toggleBtn.style.display = hasNoCommentOr404 ? "inline-block" : "none";

  const exportBtns = Array.from(pdfButtons.querySelectorAll(".cta-btn"))
    .filter(btn => btn.id !== "toggleHideBtn");
  exportBtns.forEach(btn => {
    btn.style.display = hasWarranted ? "inline-block" : "none";
  });
}

// -----------------------------
// Fetch comments (SSE)
// -----------------------------
async function fetchComments() {
  const textarea = document.getElementById("urls");
  const urls = textarea.value.trim().split("\n").map(u => u.trim()).filter(Boolean);

  const warning   = document.getElementById("warning");
  const progress  = document.getElementById("progress");
  const tbody     = document.querySelector("#results tbody");

  if (!urls.length) {
    alert("Please enter at least one URL.");
    return;
  }

  if (urls.length > 50) {
    warning.style.display = "block";
    warning.innerText = `⚠️ Too many URLs (${urls.length}). Please remove ${urls.length - 50}.`;
    textarea.style.border = "2px solid red";
    return;
  } else {
    warning.style.display = "none";
    textarea.style.border = "";
  }

  const seen = new Set();
  const duplicates = [];
  urls.forEach(url => (seen.has(url) ? duplicates.push(url) : seen.add(url)));
  if (duplicates.length) {
    warning.style.display = "block";
    warning.innerHTML = `
      ❌ Duplicate URL(s) detected:<br>
      ${duplicates.map(d => `<div style="color:red;">${d}</div>`).join("")}
      <br>Please remove duplicates before running.
    `;
    textarea.style.border = "2px solid red";
    return;
  }

  if (evtSource) evtSource.close();
  tbody.innerHTML = "";
  progress.innerText = "";
  progress.style.display = "block";
  document.getElementById("loading").style.display = "block";
  document.getElementById("time-taken").style.display = "none";
  document.getElementById("results").style.display = "none";

  hasWarranted = false;
  hideMode = false;
  hasNoCommentOr404 = false;
  updateButtonsVisibility();

  const startTime = performance.now();
  evtSource = new EventSource(`/progress-comments?urls=${encodeURIComponent(urls.join(","))}`);

  evtSource.onmessage = event => {
    const data = JSON.parse(event.data);

    if (data.error) {
      warning.style.display = "block";
      warning.innerText = "❌ Error: " + data.error;
      evtSource.close();
      evtSource = null;
      console.error("SSE Error:", data.error);
      return;
    }

    if (data.done) {
      evtSource.close();
      evtSource = null;
      document.getElementById("loading").style.display = "none";
      progress.style.display = "none";
      const seconds = ((performance.now() - startTime) / 1000).toFixed(2);
      document.getElementById("time-taken").innerText = `✅ Completed in ${seconds} seconds`;
      document.getElementById("time-taken").style.display = "block";
      updateButtonsVisibility();
      console.log("All URLs processed. Total time:", seconds, "seconds");
      return;
    }

    const { progress: count, total, result, cpu, memory } = data;

    progress.innerText = `⏳ Loading ${count} of ${total} → ${result.url} | CPU: ${cpu} | Memory: ${memory} MB`;
    console.log(`URL: ${result.url} | CPU: ${cpu} | Memory: ${memory} MB`);

    if (count === 1) document.getElementById("results").style.display = "table";

    renderResultRow(result, tbody);

    result.comments.forEach(c => {
      if (c.classification === "Page Not Found") console.warn(`⚠️ Page Not Found: ${result.url}`);
      if (c.classification === "No comments") console.info(`ℹ️ No comments: ${result.url}`);
      if (c.classification === "Does Warrant") console.log(`🔴 Warranted comment detected on: ${result.url}`);
    });
  };
}

// -----------------------------
// Render one article row
// -----------------------------
function renderResultRow(result, tbody) {
  const commentsToShow = result.comments.slice(0, 5);
  const hiddenCount = result.comments.length - commentsToShow.length;

  commentsToShow.forEach((cmt, idx) => {
    const tr = document.createElement("tr");

    if (idx === 0) {
      const urlTd = document.createElement("td");
      urlTd.innerHTML =
        `<a href="${result.url}" target="_blank">${result.url}</a>` +
        (result.commentCount
          ? ` <span style="background:#009ed8;color:#fff;padding:2px 6px;border-radius:6px;font-size:12px;margin-left:6px;">💬 ${result.commentCount}</span>`
          : "");
      urlTd.rowSpan = commentsToShow.length + (hiddenCount > 0 ? 1 : 0);
      tr.appendChild(urlTd);
    }

    const commentTd = document.createElement("td");
    commentTd.innerText = cmt.comment;
    tr.appendChild(commentTd);

    const classTd = document.createElement("td");
    classTd.innerHTML = formatClassification(cmt.classification);
    tr.appendChild(classTd);

    tbody.appendChild(tr);

    if (cmt.classification === "Does Warrant") hasWarranted = true;
    if (cmt.classification === "No comments" || cmt.classification === "Page Not Found") {
      hasNoCommentOr404 = true;
    }
  });

  if (hiddenCount > 0) {
    const tr = document.createElement("tr");
    const extraTd = document.createElement("td");
    extraTd.colSpan = 2;
    extraTd.style.textAlign = "center";
    extraTd.innerHTML = `<a href="${result.url}" target="_blank" style="color:#009ed8;text-decoration:none;">
      ➕ ${hiddenCount} more comments – view on article
    </a>`;
    tr.appendChild(extraTd);
    tbody.appendChild(tr);
  }

  updateButtonsVisibility();
}

// -----------------------------
// Toggle Hide/Show No Comments / 404
// -----------------------------
function toggleHiddenRows() {
  const button = document.getElementById("toggleHideBtn");
  const rows = document.querySelectorAll("#results tbody tr");
  const scrollY = window.scrollY;

  hideMode = !hideMode;
  rows.forEach(row => {
    const text = row.innerText.toLowerCase();
    if (hideMode) {
      if (text.includes("no comments") || text.includes("page not found"))
        row.style.display = "none";
    } else {
      row.style.display = "";
    }
  });

  button.innerText = hideMode
    ? "Show No Comments / 404"
    : "Hide No Comments / 404";

  window.scrollTo(0, scrollY);
}

// -----------------------------
// Classification label styling
// -----------------------------
function formatClassification(type) {
  if (type === "Does Warrant") return `<span style="color:red;font-weight:bold;">Contains Warrant</span>`;
  if (type === "Does Not Warrant") return `<span style="color:green;font-weight:bold;">Does Not Warrant</span>`;
  if (type === "No comments") return `<span style="color:gray;font-weight:bold;">No Comments</span>`;
  if (type === "Page Not Found") return `<span style="color:orange;font-weight:bold;">⚠️ Page Not Found</span>`;
  if (type === "Error") return `<span style="color:red;font-weight:bold;">❌ Error</span>`;
  return `<span style="color:black;">${type}</span>`;
}

// -----------------------------
// Reset UI
// -----------------------------
function clearData() {
  if (evtSource) {
    evtSource.close();
    evtSource = null;
  }
  const textarea = document.getElementById("urls");
  textarea.value = "";
  textarea.style.border = "";
  document.querySelector("#results tbody").innerHTML = "";
  document.getElementById("results").style.display = "none";
  document.getElementById("loading").style.display = "none";
  document.getElementById("time-taken").style.display = "none";
  document.getElementById("warning").style.display = "none";
  document.getElementById("progress").style.display = "none";
  document.getElementById("progress").innerText = "";

  hasWarranted = false;
  hideMode = false;
  hasNoCommentOr404 = false;

  updateButtonsVisibility();
}

// -----------------------------
// Export PDF (Only warranted URLs)
// -----------------------------
async function exportPDF(mode) {
  const rows = document.querySelectorAll("#results tbody tr");
  const results = [];
  let currentUrl = null;
  let currentUrlHasWarrant = false;

  rows.forEach(row => {
    const urlCell = row.querySelector("td:first-child a");
    const classText = row.querySelector("td:last-child")?.innerText || "";
    if (urlCell) {
      currentUrl = urlCell.href;
      currentUrlHasWarrant = false;
    }
    if (classText.includes("Contains Warrant")) currentUrlHasWarrant = true;
    const nextRow = row.nextElementSibling;
    const nextIsNew = nextRow && nextRow.querySelector("td:first-child a");
    if (currentUrl && currentUrlHasWarrant && (nextIsNew || !nextRow)) {
      results.push({ url: currentUrl });
      currentUrlHasWarrant = false;
    }
  });

  if (!results.length) {
    alert("⚠️ No warranted comments found.");
    return;
  }

  const res = await fetch("/export-pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ results, mode, filter: "warrant" })
  });

  if (!res.ok) {
    const text = await res.text();
    alert("❌ PDF export failed: " + text);
    return;
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  if (mode === "view") window.open(url, "_blank");
  else {
    const a = document.createElement("a");
    a.href = url;
    a.download = "warranted-urls.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
}

// -----------------------------
// Export CSV (URLs only)
// -----------------------------
function exportCSV() {
  const rows = document.querySelectorAll("#results tbody tr");
  const warrantedUrls = [];
  let currentUrl = null;
  let currentUrlHasWarrant = false;

  rows.forEach(row => {
    const urlCell = row.querySelector("td:first-child a");
    const classText = row.querySelector("td:last-child")?.innerText || "";
    if (urlCell) {
      currentUrl = urlCell.href;
      currentUrlHasWarrant = false;
    }
    if (classText.includes("Contains Warrant")) currentUrlHasWarrant = true;
    const nextRow = row.nextElementSibling;
    const nextIsNew = nextRow && nextRow.querySelector("td:first-child a");
    if (currentUrl && currentUrlHasWarrant && (nextIsNew || !nextRow)) {
      warrantedUrls.push(currentUrl);
      currentUrlHasWarrant = false;
    }
  });

  if (!warrantedUrls.length) {
    alert("⚠️ No warranted comments found.");
    return;
  }

  const csvContent = warrantedUrls.join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = "warranted-urls.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}


