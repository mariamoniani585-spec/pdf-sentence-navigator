document.getElementById("openViewer").addEventListener("click", async () => {
  await chrome.tabs.create({ url: chrome.runtime.getURL("viewer.html") });
  window.close();
});
