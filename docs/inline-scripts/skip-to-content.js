{
  let skipLink = document.querySelector('#skip-link')

  skipLink?.addEventListener('click', event => {
    event.preventDefault()
    let main = document.querySelector('main')
    if (main) {
      main.setAttribute('tabindex', '-1')
      main.focus()
    }
  })
}
