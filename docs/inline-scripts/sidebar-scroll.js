{
  let storageKey = 'SIDEBAR_SCROLL_POSITION'
  let menu = document.querySelector('#menu')

  if (menu) {
    let savedScrollPosition = sessionStorage.getItem(storageKey)
    if (savedScrollPosition) {
      menu.scrollTop = Number(savedScrollPosition)
    }

    menu.addEventListener('scrollend', () => {
      sessionStorage.setItem(storageKey, String(menu.scrollTop))
    })
  }
}
