const main = document.getElementById("main");
const sessionTab = document.getElementById("session-tab");

const screenLoaders = {};
let previousTab = null;

// Runs `loader` each time the screen opens
export function onScreenShow(screenName, loader) {
  screenLoaders[screenName] = loader;
}

export async function navigate(tab) {
  const destination = tab.dataset.view;
  const nextScreen = document.querySelector(`[data-screen="${destination}"]`);

  if (!nextScreen) return;

  const activeTab = document.querySelector(".tab.active");

  if (activeTab) {
    if (destination === "settings" && activeTab !== tab) {
      previousTab = activeTab;
    }

    activeTab.classList.remove("active");

    const currentScreen = document.querySelector(
      `[data-screen="${activeTab.dataset.view}"]`,
    );
    if (currentScreen) currentScreen.hidden = true;
  }

  tab.classList.add("active");
  nextScreen.hidden = false;

  document.querySelectorAll('[role="tab"]').forEach((navTab) => {
    navTab.setAttribute("aria-selected", String(navTab === tab));
  });

  const loader = screenLoaders[destination];

  if (loader) {
    try {
      await loader();
    } catch (error) {
      console.error(`Could not load the ${destination} screen:`, error);
    }
  }

  main.scrollTo({ top: 0 });
}

// To the tab open before settings
export function goBack() {
  return navigate(previousTab ?? sessionTab);
}
