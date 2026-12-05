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
  var linkTargets = []

  var linkLayer = document.createElement('div')
  linkLayer.id = '__pm_link_layer'
  linkLayer.style.position = 'fixed'
  linkLayer.style.inset = '0'
  linkLayer.style.zIndex = '2147483645'
  linkLayer.style.pointerEvents = 'none'
  linkLayer.style.display = 'none'
  document.body.appendChild(linkLayer)

  function positionLinks() {
    for (var i = 0; i < linkTargets.length; i++) {
      var entry = linkTargets[i]
      if (!entry.el || !entry.el.isConnected) {
        entry.box.style.display = 'none'
        continue
      }
      var r = entry.el.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) {
        entry.box.style.display = 'none'
        continue
      }
      entry.box.style.display = 'block'
      entry.box.style.left = r.left - 2 + 'px'
      entry.box.style.top = r.top - 2 + 'px'
      entry.box.style.width = r.width + 4 + 'px'
      entry.box.style.height = r.height + 4 + 'px'
    }
  }

  function clearLinks() {
    linkLayer.innerHTML = ''
    linkTargets = []
    linkLayer.style.display = 'none'
  }

  function showLinks(anchors, focus) {
    clearLinks()
    if (!anchors || !anchors.length) return
    anchors.forEach(function (value) {
      var el = locateElement({ kind: 'data-pm-id', value: value })
      if (!el) return
      var box = document.createElement('div')
      box.style.position = 'fixed'
      box.style.border = '2px dashed #f59e0b'
      box.style.background = 'rgba(245,158,11,0.07)'
      box.style.borderRadius = '4px'
      box.style.pointerEvents = 'none'
      linkLayer.appendChild(box)
      linkTargets.push({ el: el, box: box })
    })
    if (linkTargets.length) {
      linkLayer.style.display = 'block'
      positionLinks()
      if (focus && linkTargets[0].el.scrollIntoView) {
        linkTargets[0].el.scrollIntoView({
          block: 'center',
          behavior: 'smooth'
        })
        setTimeout(positionLinks, 380)
      }
    }
  }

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
      var owner = target.closest
        ? target.closest('[data-pm-id]')
        : null
      post({
        source: 'pm-demo',
        type: 'pm:select',
        payload: {
          anchor: anchorOf(target),
          pmId: owner ? owner.getAttribute('data-pm-id') : '',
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
      positionLinks()
      post({ source: 'pm-demo', type: 'pm:viewport' })
    },
    true
  )

  window.addEventListener('resize', function () {
    refreshSelected()
    positionLinks()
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
    if (data.type === 'pm:link') {
      showLinks(data.anchors || [], !!data.focus)
    }
  })

  window.__pmLocate = rectOf
  window.__pmAnchorOf = anchorOf
  window.__pmLink = showLinks

  post({ source: 'pm-demo', type: 'pm:ready' })
})()
