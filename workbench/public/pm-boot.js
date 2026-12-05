;(function () {
  'use strict'

  var HOVER_ID = '__pm_hover_box'
  var SELECT_ID = '__pm_select_box'

  function makeBox(id, color, fill) {
    var box = document.createElement('div')
    box.id = id
    box.style.position = 'fixed'
    box.style.zIndex = '2147483646'
    box.style.pointerEvents = 'none'
    box.style.border = '2px solid ' + color
    box.style.background = fill
    box.style.borderRadius = '3px'
    box.style.display = 'none'
    box.style.left = '0'
    box.style.top = '0'
    document.body.appendChild(box)
    return box
  }

  var hoverBox = makeBox(HOVER_ID, '#4f8cff', 'rgba(79,140,255,0.12)')
  var selectBox = makeBox(SELECT_ID, '#22c55e', 'rgba(34,197,94,0.10)')
  var annotate = true

  function place(box, el) {
    if (!el) {
      box.style.display = 'none'
      return
    }
    var r = el.getBoundingClientRect()
    box.style.display = 'block'
    box.style.left = r.left + 'px'
    box.style.top = r.top + 'px'
    box.style.width = r.width + 'px'
    box.style.height = r.height + 'px'
  }

  function cssEscape(value) {
    if (window.CSS && window.CSS.escape) return window.CSS.escape(value)
    return String(value).replace(/["\\]/g, '\\$&')
  }

  function anchorOf(el) {
    var pmId = el.getAttribute && el.getAttribute('data-pm-id')
    if (pmId) return { kind: 'data-pm-id', value: pmId }
    if (el.id) return { kind: 'id', value: el.id }

    var parts = []
    var node = el
    while (node && node.nodeType === 1 && node !== document.documentElement) {
      var part = node.tagName.toLowerCase()
      var parent = node.parentElement
      if (parent) {
        var siblings = Array.prototype.filter.call(
          parent.children,
          function (child) {
            return child.tagName === node.tagName
          }
        )
        if (siblings.length > 1) {
          part += ':nth-of-type(' + (siblings.indexOf(node) + 1) + ')'
        }
      }
      parts.unshift(part)
      node = parent
    }
    return { kind: 'path', value: parts.join(' > ') }
  }

  function locateElement(anchor) {
    if (!anchor) return null
    try {
      if (anchor.kind === 'data-pm-id') {
        return document.querySelector(
          '[data-pm-id="' + cssEscape(anchor.value) + '"]'
        )
      }
      if (anchor.kind === 'id') {
        return document.getElementById(anchor.value)
      }
      return document.querySelector(anchor.value)
    } catch (err) {
      return null
    }
  }

  function rectOf(anchor) {
    var el = locateElement(anchor)
    if (!el) return null
    var r = el.getBoundingClientRect()
    return {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height
    }
  }

  function labelOf(el) {
    var pmId = el.getAttribute && el.getAttribute('data-pm-id')
    var text = (el.textContent || '').trim().replace(/\s+/g, ' ')
    if (text) return text.slice(0, 24)
    var hint =
      (el.getAttribute && el.getAttribute('aria-label')) ||
      (el.getAttribute && el.getAttribute('placeholder'))
    if (hint) return hint.slice(0, 24)
    if (pmId) return pmId
    if (el.id) return '#' + el.id
    return el.tagName.toLowerCase()
  }

  function post(message) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(message, '*')
    }
  }

  var selectedEl = null

  function refreshSelected() {
    place(selectBox, selectedEl)
  }

  document.addEventListener(
    'mouseover',
    function (event) {
      if (!annotate) return
      var target = event.target
      if (!target || target.nodeType !== 1) return
      if (target.id === HOVER_ID || target.id === SELECT_ID) return
      place(hoverBox, target)
    },
    true
  )

  document.addEventListener(
    'mouseout',
    function (event) {
      var related = event.relatedTarget
      if (!related || related.nodeType !== 1) {
        hoverBox.style.display = 'none'
      }
    },
    true
  )

  document.addEventListener(
    'click',
    function (event) {
      if (!annotate) return
      var target = event.target
      if (!target || target.nodeType !== 1) return
      if (target.id === HOVER_ID || target.id === SELECT_ID) return
      if (!annotate) return
      event.preventDefault()
      event.stopPropagation()
      selectedEl = target
      refreshSelected()
      post({
        source: 'pm-demo',
        type: 'pm:select',
        payload: {
          anchor: anchorOf(target),
          tag: target.tagName.toLowerCase(),
          label: labelOf(target),
          text: (target.textContent || '').trim().slice(0, 80)
        }
      })
    },
    true
  )

  window.addEventListener(
    'scroll',
    function () {
      refreshSelected()
      post({ source: 'pm-demo', type: 'pm:viewport' })
    },
    true
  )

  window.addEventListener('resize', function () {
    refreshSelected()
    post({ source: 'pm-demo', type: 'pm:viewport' })
  })

  window.addEventListener('message', function (event) {
    var data = event.data
    if (!data || data.source !== 'pm-workbench') return
    if (data.type === 'pm:mode') {
      annotate = !!data.annotate
      if (!annotate) {
        hoverBox.style.display = 'none'
        selectBox.style.display = 'none'
      }
    }
  })

  window.__pmLocate = rectOf
  window.__pmAnchorOf = anchorOf

  post({ source: 'pm-demo', type: 'pm:ready' })
})()
