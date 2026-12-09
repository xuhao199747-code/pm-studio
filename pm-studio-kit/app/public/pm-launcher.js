;(function () {
  'use strict'

  if (window.self !== window.top) return
  if (window.__pmLauncherMounted) return
  window.__pmLauncherMounted = true

  var script =
    document.currentScript ||
    document.querySelector('script[data-pm-workbench], script[src*="pm-launcher.js"]')

  function attr(name, fallback) {
    var value = script && script.getAttribute(name)
    return value || fallback
  }

  function workbenchBase() {
    var explicit = attr('data-workbench', '')
    if (explicit) return explicit.replace(/\/+$/, '')
    try {
      return new URL(script.src).origin
    } catch (err) {
      return window.location.origin
    }
  }

  var remembered = ''
  try {
    remembered = window.localStorage.getItem('pm.feature') || ''
  } catch (err) {
    /* ignore storage failures */
  }
  var feature =
    attr('data-feature', '') || remembered || ''
  var base = workbenchBase()
  var positionKey = 'pm.launcher.position'

  var ball = document.createElement('button')
  ball.type = 'button'
  ball.id = '__pm_launcher'
  ball.setAttribute('aria-label', '打开 PRD 评审模式')
  ball.title = '打开评审模式'
  ball.textContent = '评'
  ball.style.cssText = [
    'position:fixed',
    'z-index:2147483000',
    'right:28px',
    'bottom:28px',
    'width:46px',
    'height:46px',
    'border-radius:50%',
    'border:1px solid rgba(255,255,255,0.28)',
    'background:linear-gradient(135deg,#4f8cff,#2f6df6)',
    'color:#fff',
    'font:600 15px/1 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif',
    'box-shadow:0 8px 24px rgba(16,34,74,0.38)',
    'cursor:grab',
    'user-select:none',
    'touch-action:none',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'padding:0'
  ].join(';')

  try {
    var saved = JSON.parse(window.localStorage.getItem(positionKey) || 'null')
    if (saved && typeof saved.right === 'number' && typeof saved.bottom === 'number') {
      ball.style.right = saved.right + 'px'
      ball.style.bottom = saved.bottom + 'px'
    }
  } catch (err) {
    /* ignore broken saved position */
  }

  document.body.appendChild(ball)

  var overlay = null
  var frame = null
  var drag = null
  var suppressClick = false

  function targetHref() {
    var base = attr('data-target', '')
    if (!base) return window.location.href
    try {
      var target = new URL(base)
      var loc = window.location
      if (!target.pathname || target.pathname === '/') {
        target.pathname = loc.pathname
      }
      target.search = loc.search
      target.hash = loc.hash
      return target.toString()
    } catch (err) {
      return window.location.href
    }
  }

  function overlayUrl() {
    var url = new URL(base + '/__pm/')
    url.searchParams.set('embed', '1')
    if (feature) url.searchParams.set('feature', feature)
    url.searchParams.set('target', targetHref())
    return url.toString()
  }

  function onMessage(event) {
    if (!frame || event.source !== frame.contentWindow) return
    var data = event.data
    if (!data || data.source !== 'pm-workbench') return
    if (data.type === 'pm:close') close()
  }

  function onKey(event) {
    if (event.key === 'Escape') close()
  }

  function open() {
    if (overlay) return
    overlay = document.createElement('div')
    overlay.id = '__pm_overlay'
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:2147483600',
      'background:#0f1115',
      'opacity:0',
      'transition:opacity .16s ease'
    ].join(';')

    frame = document.createElement('iframe')
    frame.title = 'PRD 评审模式'
    frame.src = overlayUrl()
    frame.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#0f1115'

    overlay.appendChild(frame)
    document.body.appendChild(overlay)
    ball.style.display = 'none'
    window.requestAnimationFrame(function () {
      if (overlay) overlay.style.opacity = '1'
    })

    window.addEventListener('message', onMessage)
    window.addEventListener('keydown', onKey)
  }

  function close() {
    if (!overlay) return
    var current = overlay
    overlay = null
    frame = null
    current.style.opacity = '0'
    window.setTimeout(function () {
      if (current.parentNode) current.parentNode.removeChild(current)
    }, 160)
    ball.style.display = 'flex'
    window.removeEventListener('message', onMessage)
    window.removeEventListener('keydown', onKey)
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value))
  }

  ball.addEventListener('pointerdown', function (event) {
    event.preventDefault()
    var rect = ball.getBoundingClientRect()
    drag = {
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      moved: false
    }
    ball.setPointerCapture(event.pointerId)
    ball.style.cursor = 'grabbing'
  })

  ball.addEventListener('pointermove', function (event) {
    if (!drag) return
    var dx = event.clientX - drag.startX
    var dy = event.clientY - drag.startY
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true
    if (!drag.moved) return
    var left = clamp(event.clientX - drag.offsetX, 8, window.innerWidth - 54)
    var top = clamp(event.clientY - drag.offsetY, 8, window.innerHeight - 54)
    ball.style.left = left + 'px'
    ball.style.top = top + 'px'
    ball.style.right = 'auto'
    ball.style.bottom = 'auto'
  })

  ball.addEventListener('pointerup', function (event) {
    if (!drag) return
    var moved = drag.moved
    drag = null
    ball.style.cursor = 'grab'
    if (moved) {
      suppressClick = true
      var rect = ball.getBoundingClientRect()
      var right = Math.round(window.innerWidth - rect.right)
      var bottom = Math.round(window.innerHeight - rect.bottom)
      try {
        window.localStorage.setItem(
          positionKey,
          JSON.stringify({ right: right, bottom: bottom })
        )
      } catch (err) {
        /* ignore storage failures */
      }
      window.setTimeout(function () {
        suppressClick = false
      }, 0)
    } else {
      open()
    }
  })

  ball.addEventListener('pointercancel', function () {
    drag = null
    ball.style.cursor = 'grab'
  })

  ball.addEventListener('click', function () {
    if (suppressClick) return
    open()
  })

  window.PMWorkbench = {
    open: open,
    close: close,
    toggle: function () {
      if (overlay) close()
      else open()
    }
  }
})()
