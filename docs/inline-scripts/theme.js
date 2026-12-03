{
  function getTheme() {
    let stored = localStorage.getItem('theme')
    if (stored === 'light' || stored === 'dark') {
      return stored
    }
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }

  function updateThemeColor() {
    let theme = document.documentElement.getAttribute('data-theme')
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#232428' : '#f4f5fb')
  }

  let theme = getTheme()
  document.documentElement.setAttribute('data-theme', theme)
  localStorage.setItem('theme', theme)
  updateThemeColor()

  let observer = new MutationObserver(updateThemeColor)
  observer.observe(document.documentElement, {
    attributeFilter: ['data-theme'],
    attributes: true,
  })

  addEventListener('pageshow', event => {
    if (event.persisted) {
      document.documentElement.setAttribute('data-theme', getTheme())
    }
  })
}
