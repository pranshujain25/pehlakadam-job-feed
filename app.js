const CITY_ALIASES = {
  bangalore: "Bengaluru",
  gurgaon: "Gurugram",
  delhi: "New Delhi",
  "navi mumbai": "Mumbai",
};

function toTitleCase(text) {
  return text.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function normalizeCity(city) {
  const cleaned = String(city || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  return CITY_ALIASES[cleaned] || toTitleCase(cleaned);
}

function minYears(experience) {
  const e = String(experience || "").toLowerCase();
  if (e.includes("fresher") || e.includes("intern")) {
    return 0;
  }
  const nums = e.match(/\d+/g);
  if (!nums || nums.length === 0) {
    return null;
  }
  return Math.min(...nums.map((n) => Number.parseInt(n, 10)));
}

function isFresher(job) {
  const years = minYears(job.experience);
  return years !== null && years <= 1;
}

function dedupe(jobs) {
  const seen = new Set();
  const out = [];
  for (const job of jobs) {
    const key = [
      String(job.company || "").trim().toLowerCase(),
      String(job.title || "").trim().toLowerCase(),
      normalizeCity(job.city).toLowerCase(),
    ].join("|||");

    if (!seen.has(key)) {
      seen.add(key);
      out.push(job);
    }
  }
  return out;
}

function fresherFeed(jobs) {
  return dedupe(jobs)
    .filter(isFresher)
    .map((job) => ({
      ...job,
      city: normalizeCity(job.city),
    }))
    .sort((a, b) => String(b.posted_on || "").localeCompare(String(a.posted_on || "")));
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function createJobCard(job) {
  const card = document.createElement("article");
  card.className = "job-card";

  const top = document.createElement("div");

  const title = document.createElement("h2");
  title.className = "job-title";
  title.textContent = job.title;

  const company = document.createElement("p");
  company.className = "job-company";
  company.textContent = job.company;

  const badges = document.createElement("div");
  badges.className = "badges";

  const cityBadge = document.createElement("span");
  cityBadge.className = "badge badge-city";
  cityBadge.textContent = job.city;

  const expBadge = document.createElement("span");
  expBadge.className = "badge badge-exp";
  expBadge.textContent = job.experience;

  badges.append(cityBadge, expBadge);
  top.append(title, company, badges);

  const footer = document.createElement("div");
  footer.className = "job-footer";

  const posted = document.createElement("span");
  posted.className = "job-date";
  posted.textContent = `Posted ${formatDate(job.posted_on)}`;

  footer.append(posted);

  if (typeof job.url === "string" && /^https?:\/\//i.test(job.url)) {
    const link = document.createElement("a");
    link.className = "apply-link";
    link.href = job.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "View Job";
    footer.append(link);
  }

  card.append(top, footer);
  return card;
}

async function init() {
  const searchInput = document.getElementById("search-input");
  const citySelect = document.getElementById("city-filter");
  const resultCount = document.getElementById("result-count");
  const clearBtn = document.getElementById("clear-filters");
  const emptyResetBtn = document.getElementById("empty-reset");
  const jobListEl = document.getElementById("job-list");
  const emptyStateEl = document.getElementById("empty-state");
  const errorStateEl = document.getElementById("error-state");
  const errorMessageEl = document.getElementById("error-message");

  let allJobs = [];

  function populateCities(jobs) {
    const cities = Array.from(new Set(jobs.map((j) => j.city))).sort((a, b) =>
      a.localeCompare(b)
    );
    for (const city of cities) {
      const option = document.createElement("option");
      option.value = city;
      option.textContent = city;
      citySelect.append(option);
    }
  }

  function render() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedCity = citySelect.value;

    const filtered = allJobs.filter((job) => {
      const matchesCity = !selectedCity || job.city === selectedCity;
      const matchesQuery =
        !query ||
        job.title.toLowerCase().includes(query) ||
        job.company.toLowerCase().includes(query);
      return matchesCity && matchesQuery;
    });

    jobListEl.replaceChildren(...filtered.map(createJobCard));

    const hasFilters = Boolean(query || selectedCity);
    clearBtn.hidden = !hasFilters;
    emptyStateEl.hidden = filtered.length > 0;

    resultCount.textContent = `Showing ${filtered.length} of ${allJobs.length} fresher jobs`;
  }

  function resetFilters() {
    searchInput.value = "";
    citySelect.value = "";
    render();
  }

  try {
    const response = await fetch("./data/jobs.json");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const rawJobs = await response.json();
    allJobs = fresherFeed(rawJobs);

    populateCities(allJobs);
    render();

    searchInput.addEventListener("input", render);
    citySelect.addEventListener("change", render);
    clearBtn.addEventListener("click", resetFilters);
    emptyResetBtn.addEventListener("click", resetFilters);
  } catch (err) {
    resultCount.textContent = "Failed to load jobs";
    errorMessageEl.textContent = `Could not load ./data/jobs.json (${err.message}). Run a local web server (e.g. python -m http.server 8000) to preview.`;
    errorStateEl.hidden = false;
  }
}

init();