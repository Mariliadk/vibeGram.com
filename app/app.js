const feedList = document.querySelector("#feed-list");
const profileSwitcher = document.querySelector("#profile-switcher");
const newPostDialog = document.querySelector("#new-post-dialog");
const newPostForm = document.querySelector("#new-post-form");
const feedTabs = document.querySelectorAll(".feed-tab");
const feedView = document.querySelector("#feed-view");
const settingsView = document.querySelector("#settings-view");
const activityProfileName = document.querySelector("#activity-profile-name");
const activitySummary = document.querySelector("#activity-summary");
const activityChart = document.querySelector("#activity-chart");
const activityCounts = document.querySelector("#activity-counts");
const activityFeedback = document.querySelector("#activity-feedback");
const quickActivityForm = document.querySelector("#quick-activity-form");
const predictionTestForm = document.querySelector("#settings-prediction-form");
const predictionRate = document.querySelector("#prediction-rate");
const predictionLevel = document.querySelector("#prediction-level");
const predictionPath = document.querySelector("#prediction-path");

const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const demoMinutes = {
  elena: [18, 24, 16, 30, 22, 34, 11],
  giannis: [12, 25, 18, 19, 29, 21, 10],
  maria: [22, 18, 28, 21, 32, 25, 14],
};

const profiles = {
  elena: {
    displayName: "Elena",
    handle: "elena.travels",
    category: "travel",
    followerCount: 15400,
  },
  giannis: {
    displayName: "Giannis",
    handle: "giannis.tech",
    category: "tech",
    followerCount: 8200,
  },
  maria: {
    displayName: "Maria",
    handle: "maria.food",
    category: "food",
    followerCount: 25600,
  },
};

const categoryLabels = {
  travel: "Travel",
  tech: "Tech",
  food: "Food",
  fitness: "Fitness",
  art: "Art",
};

const categoryHashtags = {
  travel: ["slowtravel", "postcards"],
  tech: ["buildinpublic", "creativecode"],
  food: ["homecooking", "goodthings"],
  fitness: ["morningmovement", "keepgoing"],
  art: ["studiolife", "colorstudy"],
};

const featureLabels = {
  follower_count: "Audience size",
  hashtag_count: "Hashtags",
  has_media: "Post format",
  posting_hour: "Posting hour",
  interest_match: "Profile interest",
};

let model;
let posts = [];
let photoPresets = {};
let currentProfileId = profileSwitcher.value;
let activeFeed = "recommended";
let expandedRecommendationId = null;
const followedHandles = { elena: new Set(), giannis: new Set(), maria: new Set() };
const likedPostIds = { elena: new Set(), giannis: new Set(), maria: new Set() };
const activityByProfile = Object.fromEntries(
  Object.entries(demoMinutes).map(([profileId, minutes]) => [
    profileId,
    {
      dailyMinutes: [...minutes],
      counts: { likes: 0, follows: 0, posts: 0, whyViews: 0 },
    },
  ]),
);

function activeFollows() {
  return followedHandles[currentProfileId];
}

function activeLikes() {
  return likedPostIds[currentProfileId];
}

function currentProfile() {
  return profiles[currentProfileId];
}

function formatFeatureValue(name, value) {
  if (name === "follower_count") return `${Math.round(value).toLocaleString()} followers`;
  if (name === "hashtag_count") return `${value} hashtags`;
  if (name === "has_media") return value >= 0.5 ? "a visual post" : "text only";
  if (name === "posting_hour") return `${String(Math.round(value)).padStart(2, "0")}:00`;
  if (name === "interest_match") return value >= 0.5 ? "matches this profile" : "another topic";
  return String(value);
}

function valuesFor(post) {
  const profile = currentProfile();
  const values = {
    follower_count: post.follower_count ?? profile.followerCount,
    hashtag_count: post.hashtags.length,
    has_media: Number(post.has_media ?? 1),
    posting_hour: post.posting_hour,
    interest_match: Number(post.category === profile.category),
  };
  return model.feature_names.map((name) => {
    if (!(name in values)) throw new Error(`Unknown model input: ${name}`);
    return values[name];
  });
}

function predictTree(tree, values, path) {
  if (!Number.isInteger(tree.feature)) return tree.value;

  const name = model.feature_names[tree.feature];
  const value = values[tree.feature];
  const goesLeft = value <= tree.threshold;
  path.push(
    `${featureLabels[name] ?? name}: ${formatFeatureValue(name, value)} is ${goesLeft ? "at or below" : "above"} the model split of ${formatFeatureValue(name, tree.threshold)}.`,
  );
  return predictTree(goesLeft ? tree.left : tree.right, values, path);
}

function evaluatePost(post) {
  const path = [];
  const prediction = predictTree(model.tree, valuesFor(post), path);
  return { ...post, predictedRate: Math.max(0, Math.min(15, prediction)), decisionPath: path };
}

function getVisiblePosts() {
  const rankedPosts = posts.map(evaluatePost);
  rankedPosts.sort((left, right) => {
    if (left.isNew !== right.isNew) return left.isNew ? -1 : 1;
    return right.predictedRate - left.predictedRate;
  });
  if (activeFeed === "following") {
    const followed = activeFollows();
    return rankedPosts.filter((post) => followed.has(post.handle));
  }
  return rankedPosts;
}

function createTextElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function createPostCard(post) {
  const article = document.createElement("article");
  article.className = "post-card";
  article.dataset.postId = String(post.id);

  const header = document.createElement("div");
  header.className = "post-header";

  const avatar = createTextElement(
    "span",
    "avatar",
    post.display_name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2),
  );
  avatar.style.background = post.avatar_color;
  avatar.setAttribute("aria-hidden", "true");

  const author = document.createElement("div");
  author.className = "author-details";
  author.append(
    createTextElement("span", "author-name", post.display_name),
    createTextElement("span", "author-handle", `@${post.handle}`),
  );

  const authorMeta = document.createElement("div");
  authorMeta.className = "author-meta";
  authorMeta.append(
    author,
    createTextElement("span", "post-age", `${post.posted} ago`),
  );

  const followButton = document.createElement("button");
  followButton.className = "follow-button";
  followButton.type = "button";
  followButton.dataset.action = "follow";
  followButton.dataset.handle = post.handle;
  const isFollowing = activeFollows().has(post.handle);
  followButton.textContent = isFollowing ? "Following" : "Follow";
  followButton.setAttribute("aria-pressed", String(isFollowing));
  header.append(avatar, authorMeta, followButton);

  const postBody = document.createElement("div");
  postBody.className = "post-body";
  const category = createTextElement(
    "span",
    `category-tag category-${post.category}`,
    categoryLabels[post.category] ?? post.category,
  );
  const matchBadge = createTextElement(
    "span",
    "match-badge",
    `✦ Match · ${post.predictedRate.toFixed(1)}% engagement`,
  );
  postBody.append(category, matchBadge);

  const caption = createTextElement("p", "post-caption", post.caption);
  postBody.append(caption);

  const hashtags = document.createElement("p");
  hashtags.className = "post-hashtags";
  hashtags.textContent = post.hashtags.map((tag) => `#${tag}`).join("  ");
  postBody.append(hashtags);

  const visual = document.createElement("div");
  visual.className = `post-visual visual-${post.category}`;
  visual.setAttribute("role", "img");
  visual.setAttribute(
    "aria-label",
    `${categoryLabels[post.category] ?? post.category} photo: ${post.caption}`,
  );
  const image = document.createElement("img");
  image.className = "post-image";
  image.alt = `${categoryLabels[post.category] ?? post.category} photo: ${post.caption}`;
  image.loading = "lazy";
  image.decoding = "async";
  image.onerror = () => {
    image.hidden = true;
    visual.classList.add("photo-fallback");
  };
  if (post.image_url) image.src = post.image_url;
  else {
    image.hidden = true;
    visual.classList.add("photo-fallback");
  }
  const photoShade = document.createElement("span");
  photoShade.className = "photo-shade";
  photoShade.setAttribute("aria-hidden", "true");
  const artLabel = createTextElement(
    "span",
    "art-label",
    post.visual_label ?? categoryLabels[post.category] ?? post.category,
  );
  artLabel.setAttribute("aria-hidden", "true");
  visual.append(image, photoShade, artLabel);

  const actions = document.createElement("div");
  actions.className = "post-actions";

  const likeButton = document.createElement("button");
  const isLiked = activeLikes().has(String(post.id));
  likeButton.className = `action-button like-button${isLiked ? " liked" : ""}`;
  likeButton.type = "button";
  likeButton.dataset.action = "like";
  likeButton.dataset.postId = String(post.id);
  likeButton.setAttribute("aria-pressed", String(isLiked));
  likeButton.append(
    createTextElement("span", "like-icon", isLiked ? "♥" : "♡"),
    document.createTextNode(" Like"),
  );

  const likeCount = createTextElement(
    "span",
    "like-count",
    post.likes.toLocaleString(),
  );
  likeButton.append(document.createTextNode(" "), likeCount);

  const whyButton = createTextElement("button", "action-button why-button", "Why recommended?");
  whyButton.type = "button";
  whyButton.dataset.action = "why";
  whyButton.dataset.postId = String(post.id);
  const isExpanded = expandedRecommendationId === String(post.id);
  whyButton.setAttribute("aria-expanded", String(isExpanded));
  actions.append(likeButton, whyButton);

  const pathSection = document.createElement("section");
  pathSection.className = `recommendation-detail${isExpanded ? " open" : ""}`;
  pathSection.hidden = !isExpanded;
  pathSection.setAttribute("aria-label", "Decision Tree recommendation explanation");
  pathSection.append(
    createTextElement("h3", "recommendation-title", "Why this is in your feed"),
  );
  const pathList = document.createElement("ol");
  for (const rule of post.decisionPath) {
    pathList.append(createTextElement("li", "path-rule", rule));
  }
  pathSection.append(pathList);

  article.append(header, postBody, visual, actions, pathSection);
  return article;
}

function renderFeed() {
  if (!model) return;
  const visiblePosts = getVisiblePosts();
  feedList.replaceChildren();

  if (visiblePosts.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.append(
      createTextElement("span", "empty-icon", "♡"),
      createTextElement("h3", "empty-title", "Your following feed is ready when you are."),
      createTextElement("p", "empty-copy", "Follow a creator to see their posts collected here."),
    );
    feedList.append(empty);
    return;
  }

  for (const post of visiblePosts) {
    feedList.append(createPostCard(post));
  }
}

function switchFeed(feed) {
  activeFeed = feed;
  for (const tab of feedTabs) {
    const selected = tab.dataset.feed === feed;
    tab.classList.toggle("active", selected);
    tab.setAttribute("aria-pressed", String(selected));
  }
  renderFeed();
}

function renderActivity() {
  const activity = activityByProfile[currentProfileId];
  const minutes = activity.dailyMinutes;
  const totalMinutes = minutes.reduce((total, value) => total + value, 0);
  const averageMinutes = totalMinutes / minutes.length;
  activityProfileName.textContent = `· ${currentProfile().displayName}`;

  activitySummary.replaceChildren();
  for (const [label, value] of [
    ["Average per day", `${averageMinutes.toFixed(0)} min`],
    ["Total this week", `${totalMinutes} min`],
  ]) {
    const tile = document.createElement("div");
    tile.className = "activity-summary-tile";
    tile.append(
      createTextElement("span", "activity-summary-label", label),
      createTextElement("strong", "activity-summary-value", value),
    );
    activitySummary.append(tile);
  }

  activityChart.replaceChildren();
  const maxMinutes = Math.max(40, ...minutes);
  for (let index = 0; index < dayLabels.length; index += 1) {
    const column = document.createElement("div");
    column.className = "chart-column";
    column.setAttribute("role", "img");
    column.setAttribute("aria-label", `${dayLabels[index]}: ${minutes[index]} minutes`);
    const value = createTextElement("span", "chart-value", `${minutes[index]}m`);
    const rail = document.createElement("div");
    rail.className = "chart-bar-rail";
    const bar = document.createElement("span");
    bar.className = "chart-bar";
    bar.style.height = `${Math.max(4, (minutes[index] / maxMinutes) * 100)}%`;
    rail.append(bar);
    column.append(value, rail, createTextElement("span", "chart-day", dayLabels[index]));
    activityChart.append(column);
  }

  activityCounts.replaceChildren();
  const labels = [
    ["Likes given", "likes"],
    ["Follows", "follows"],
    ["Posts created", "posts"],
    ["Why recommended? views", "whyViews"],
  ];
  for (const [label, key] of labels) {
    const tile = document.createElement("div");
    tile.className = "interaction-count";
    tile.append(
      createTextElement("span", "interaction-label", label),
      createTextElement("strong", "interaction-value", String(activity.counts[key])),
    );
    activityCounts.append(tile);
  }
}

function recordActivity(key, delta = 1) {
  const activity = activityByProfile[currentProfileId];
  activity.counts[key] = Math.max(0, activity.counts[key] + delta);
  const todayIndex = (new Date().getDay() + 6) % 7;
  activity.dailyMinutes[todayIndex] += 1;
  renderActivity();
}

function logQuickActivity(event) {
  event.preventDefault();
  const key = quickActivityForm.elements.type.value;
  recordActivity(key);
  const label = {
    likes: "Like",
    follows: "Follow",
    posts: "Post created",
    whyViews: "recommendation explanation view",
  }[key];
  activityFeedback.textContent = `Logged a demo ${label} for ${currentProfile().displayName}.`;
}

function resetActivity() {
  const profileId = currentProfileId;
  const likes = likedPostIds[profileId];
  for (const post of posts) {
    if (likes.has(String(post.id))) post.likes = Math.max(0, post.likes - 1);
  }
  likes.clear();
  followedHandles[profileId].clear();
  posts = posts.filter((post) => post.author_profile_id !== profileId);
  activityByProfile[profileId] = {
    dailyMinutes: [...demoMinutes[profileId]],
    counts: { likes: 0, follows: 0, posts: 0, whyViews: 0 },
  };
  expandedRecommendationId = null;
  activityFeedback.textContent = `Demo activity reset for ${currentProfile().displayName}.`;
  renderActivity();
  renderFeed();
}

function showSettings() {
  feedView.hidden = true;
  settingsView.hidden = false;
  renderActivity();
}

function showFeed() {
  settingsView.hidden = true;
  feedView.hidden = false;
}

function runTestPrediction(event) {
  event.preventDefault();
  if (!model || !predictionTestForm.reportValidity()) return;

  const category = predictionTestForm.elements.category.value;
  const testPost = {
    category,
    follower_count: Number(predictionTestForm.elements.followers.value),
    hashtags: Array(Number(predictionTestForm.elements.hashtags.value)).fill("test"),
    has_media: Number(predictionTestForm.elements.media.value),
    posting_hour: Number(predictionTestForm.elements.hour.value),
  };
  const path = [];
  const rate = Math.max(0, Math.min(15, predictTree(model.tree, valuesFor(testPost), path)));
  predictionRate.textContent = rate.toFixed(1);
  predictionLevel.textContent = rate >= 6
    ? "Strong predicted engagement"
    : rate >= 3.5
      ? "Promising engagement potential"
      : "Steady engagement potential";
  predictionPath.replaceChildren();
  for (const rule of path) {
    predictionPath.append(createTextElement("li", "path-rule", rule));
  }
}

function parseHashtags(value, category) {
  const tags = value
    .split(/[,\s]+/)
    .map((tag) => tag.trim().replace(/^#+/, "").toLowerCase())
    .filter((tag) => /^[a-z0-9_]{1,30}$/.test(tag));
  return [...new Set(tags)].slice(0, 10).length > 0
    ? [...new Set(tags)].slice(0, 10)
    : categoryHashtags[category];
}

function imageAssetKey(value) {
  const imageUrl = new URL(value);
  return `${imageUrl.origin}${imageUrl.pathname.replace(/\/+$/, "")}`;
}

function getPresetImageUrls() {
  return Object.values(photoPresets).flat().map((preset) => preset.image_url);
}

function populatePhotoPresets() {
  const category = newPostForm.elements.category.value;
  const select = newPostForm.elements.photo;
  select.replaceChildren();
  const usedAssets = new Set(
    posts.filter((post) => post.image_url).map((post) => imageAssetKey(post.image_url)),
  );
  const availablePresets = (photoPresets[category] ?? []).filter(
    (preset) => !usedAssets.has(imageAssetKey(preset.image_url)),
  );
  for (const preset of availablePresets) {
    const option = document.createElement("option");
    option.value = preset.image_url;
    option.textContent = preset.label;
    select.append(option);
  }
  if (availablePresets.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "No unused presets — paste a new URL";
    select.append(option);
  }
}

function publishPost(event) {
  event.preventDefault();
  const customImageInput = newPostForm.elements.imageUrl;
  const customImageUrl = customImageInput.value.trim();
  const selectedPhotoUrl = newPostForm.elements.photo.value;
  customImageInput.setCustomValidity("");
  if (customImageUrl) {
    try {
      const customAssetKey = imageAssetKey(customImageUrl);
      const selectedPresetKey = selectedPhotoUrl
        ? imageAssetKey(selectedPhotoUrl)
        : null;
      const isSelectedPreset = customAssetKey === selectedPresetKey;
      const isReservedPreset = getPresetImageUrls().some(
        (url) => imageAssetKey(url) === customAssetKey,
      );
      const isAlreadyInFeed = posts.some(
        (post) => post.image_url && imageAssetKey(post.image_url) === customAssetKey,
      );
      if (new URL(customImageUrl).protocol !== "https:") {
        customImageInput.setCustomValidity("Use a secure HTTPS image URL.");
      } else if (!isSelectedPreset && (isReservedPreset || isAlreadyInFeed)) {
        customImageInput.setCustomValidity(
          "That photo is already used or reserved. Choose an unused preset or another image.",
        );
      }
    } catch {
      customImageInput.setCustomValidity("Enter a valid HTTPS image URL.");
    }
  }
  if (!customImageUrl && !selectedPhotoUrl) {
    customImageInput.setCustomValidity("Choose an unused preset or paste a unique image URL.");
  }
  if (!newPostForm.reportValidity()) return;

  const profile = currentProfile();
  const category = newPostForm.elements.category.value;
  const selectedPhoto = newPostForm.elements.photo.selectedOptions[0];
  const customIsSelectedPreset = customImageUrl && selectedPhotoUrl
    && imageAssetKey(customImageUrl) === imageAssetKey(selectedPhotoUrl);
  const finalImageUrl = customIsSelectedPreset
    ? selectedPhotoUrl
    : customImageUrl || selectedPhotoUrl;
  const post = {
    id: `new-${Date.now()}`,
    display_name: profile.displayName,
    handle: profile.handle,
    author_profile_id: currentProfileId,
    avatar_color: "#2e745e",
    category,
    caption: newPostForm.elements.caption.value.trim(),
    hashtags: parseHashtags(newPostForm.elements.hashtags.value, category),
    has_media: 1,
    image_url: finalImageUrl,
    follower_count: profile.followerCount,
    posting_hour: Number(newPostForm.elements.hour.value),
    posted: "just now",
    likes: 0,
    comments: 0,
    visual_label: customImageUrl && !customIsSelectedPreset
      ? "Just shared"
      : selectedPhoto.textContent,
    isNew: true,
  };

  posts.unshift(post);
  recordActivity("posts");
  newPostForm.reset();
  newPostForm.elements.hour.value = "18";
  populatePhotoPresets();
  newPostDialog.close();
  showFeed();
  switchFeed("recommended");
  const newCard = [...feedList.children].find(
    (card) => card.dataset.postId === String(post.id),
  );
  newCard?.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function loadAppData() {
  try {
    const [modelResponse, feedResponse, presetsResponse] = await Promise.all([
      fetch("/model/decision_tree.json"),
      fetch("/data/social_posts.json"),
      fetch("/data/photo_presets.json"),
    ]);
    if (!modelResponse.ok) throw new Error(`Model request failed (${modelResponse.status})`);
    if (!feedResponse.ok) throw new Error(`Feed request failed (${feedResponse.status})`);
    if (!presetsResponse.ok) throw new Error(`Photo preset request failed (${presetsResponse.status})`);

    const [loadedModel, loadedPosts, loadedPresets] = await Promise.all([
      modelResponse.json(),
      feedResponse.json(),
      presetsResponse.json(),
    ]);
    if (
      loadedModel.model_type !== "decision_tree_regressor" ||
      !Array.isArray(loadedModel.feature_names) ||
      !loadedModel.tree ||
      !Array.isArray(loadedPosts) ||
      typeof loadedPresets !== "object" ||
      loadedPresets === null
    ) {
      throw new Error("The model or synthetic feed data has an unexpected format");
    }

    const feedAssets = new Set();
    for (const post of loadedPosts) {
      if (!post.image_url) throw new Error(`Post ${post.id} is missing its photo URL`);
      const key = imageAssetKey(post.image_url);
      if (feedAssets.has(key)) throw new Error(`Feed photo is reused by post ${post.id}`);
      feedAssets.add(key);
    }

    const presetAssets = new Set();
    for (const preset of getPresetImageUrlsFor(loadedPresets)) {
      const key = imageAssetKey(preset);
      if (presetAssets.has(key)) throw new Error("A preset photo URL is duplicated");
      if (feedAssets.has(key)) throw new Error("A preset photo is already used in the feed");
      presetAssets.add(key);
    }

    model = loadedModel;
    posts = loadedPosts;
    photoPresets = loadedPresets;
    populatePhotoPresets();
    renderFeed();
  } catch (error) {
    feedList.replaceChildren();
    const message = createTextElement(
      "p",
      "feed-error",
      "Could not load VibeGram. Generate the synthetic data, train the model, and restart the app server as shown in app/README.md.",
    );
    feedList.append(message);
    console.error("Unable to load VibeGram data:", error);
  }
}

function getPresetImageUrlsFor(presets) {
  return Object.values(presets).flat().map((preset) => preset.image_url);
}

profileSwitcher.addEventListener("change", () => {
  currentProfileId = profileSwitcher.value;
  renderFeed();
  renderActivity();
});

for (const tab of feedTabs) {
  tab.addEventListener("click", () => switchFeed(tab.dataset.feed));
}

feedList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  if (button.dataset.action === "follow") {
    const handle = button.dataset.handle;
    if (activeFollows().has(handle)) {
      activeFollows().delete(handle);
      recordActivity("follows", -1);
    } else {
      activeFollows().add(handle);
      recordActivity("follows");
    }
    renderFeed();
    return;
  }

  const post = posts.find((item) => String(item.id) === button.dataset.postId);
  if (!post) return;

  if (button.dataset.action === "like") {
    if (activeLikes().has(String(post.id))) {
      activeLikes().delete(String(post.id));
      post.likes = Math.max(0, post.likes - 1);
      recordActivity("likes", -1);
    } else {
      activeLikes().add(String(post.id));
      post.likes += 1;
      recordActivity("likes");
    }
    renderFeed();
  } else if (button.dataset.action === "why") {
    const postId = String(post.id);
    expandedRecommendationId = expandedRecommendationId === postId ? null : postId;
    if (expandedRecommendationId === postId) recordActivity("whyViews");
    renderFeed();
  }
});

document.querySelector("#open-settings").addEventListener("click", showSettings);
document.querySelector("#back-to-feed").addEventListener("click", showFeed);
quickActivityForm.addEventListener("submit", logQuickActivity);
document.querySelector("#reset-activity").addEventListener("click", resetActivity);
predictionTestForm.addEventListener("submit", runTestPrediction);

document.querySelector("#open-post-dialog").addEventListener("click", () => {
  newPostDialog.showModal();
});
document.querySelector("#close-post-dialog").addEventListener("click", () => {
  newPostDialog.close();
});
newPostForm.elements.category.addEventListener("change", populatePhotoPresets);
newPostForm.addEventListener("submit", publishPost);
newPostDialog.addEventListener("click", (event) => {
  if (event.target === newPostDialog) newPostDialog.close();
});
newPostDialog.addEventListener("close", () => {
  newPostForm.reset();
  populatePhotoPresets();
});

loadAppData();
