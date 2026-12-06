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
  var badgeLayer = document.createElement('div')
  badgeLayer.id = '__pm_badge_layer'
  badgeLayer.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:2147483647',
    'pointer-events:none'
  ].join(';')
  document.body.appendChild(badgeLayer)
  var annotate = true
  var linkTargets = []
  var hoverEl = null
  var badgeEls = {}
  var mappedIds = {}
  var refreshFrame = 0

  function makeLayer(id, z) {
    var layer = document.createElement('div')
    layer.id = id
    layer.style.position = 'fixed'
    layer.style.inset = '0'
    layer.style.zIndex = String(z)
    layer.style.pointerEvents = 'none'
    layer.style.display = 'none'
    document.body.appendChild(layer)
    return layer
  }

  var linkLayerLow = makeLayer('__pm_link_layer_low', 2147483644)
  var linkLayerHigh = makeLayer('__pm_link_layer_high', 2147483645)

  function overlayAt(el, x, y) {
    if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) {
      return false
    }
    var top = document.elementFromPoint(x, y)
    if (!top) return false
    return !(top === el || el.contains(top) || top.contains(el))
  }

  function blockedByOverlay(el) {
    if (!el || !el.isConnected) return true
    var r = el.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) return true
    var points = [
      [r.left + 2, r.top + 2],
      [r.right - 2, r.top + 2],
      [r.left + 2, r.bottom - 2],
      [r.right - 2, r.bottom - 2],
      [r.left + r.width / 2, r.top + r.height / 2]
    ]
    for (var i = 0; i < points.length; i++) {
      if (overlayAt(el, points[i][0], points[i][1])) return true
    }
    return false
  }

  function insideFloating(el) {
    var node = el
    while (node && node !== document.body) {
      var cs = getComputedStyle(node)
      var z = parseInt(cs.zIndex, 10)
      if (
        (cs.position === 'fixed' || cs.position === 'absolute') &&
        !isNaN(z) &&
        z > lowZValue
      ) {
        return true
      }
      node = node.parentElement
    }
    return false
  }

  function computeLowZ() {
    var min = Infinity
    var nodes = document.body.querySelectorAll('*')
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i]
      if (
        node.closest &&
        node.closest(
          '#__pm_badge_layer, #__pm_link_layer_low, #__pm_link_layer_high'
        )
      ) {
        continue
      }
      var cs = getComputedStyle(node)
      if (
        cs.display === 'none' ||
        cs.visibility === 'hidden' ||
        (cs.position !== 'fixed' && cs.position !== 'absolute')
      ) {
        continue
      }
      var z = parseInt(cs.zIndex, 10)
      if (isNaN(z) || z <= 0) continue
      var r = node.getBoundingClientRect()
      if (
        r.width < 40 ||
        r.height < 20 ||
        r.bottom <= 0 ||
        r.top >= window.innerHeight ||
        r.right <= 0 ||
        r.left >= window.innerWidth
      ) {
        continue
      }
      if (parseFloat(cs.opacity || '1') === 0) continue
      if (z < min) min = z
    }
    return min === Infinity ? 2147483644 : Math.max(1, min - 1)
  }

  var lowZValue = 2147483644
  var lowZAt = 0
  var lowZTimer = 0

  function refreshLowZ(force) {
    var now = Date.now()
    if (!force && now - lowZAt < 400) return
    lowZAt = now
    var next = computeLowZ()
    if (next === lowZValue) return
    lowZValue = next
    linkLayerLow.style.zIndex = String(lowZValue)
  }

  function startLowZWatch() {
    if (lowZTimer) return
    lowZTimer = setInterval(function () {
      if (!linkTargets.length) {
        clearInterval(lowZTimer)
        lowZTimer = 0
        return
      }
      refreshLowZ(true)
      positionLinks()
    }, 300)
  }

  function ensureBadge(id) {
    if (badgeEls[id]) return badgeEls[id]
    var badge = document.createElement('button')
    badge.type = 'button'
    badge.className = '__pm-prd-badge'
    badge.setAttribute('data-pm-for', id)
    badge.textContent = 'P'
    badge.title = '查看对应 PRD'
    badge.style.cssText = [
      'position:absolute',
      'width:18px',
      'height:18px',
      'padding:0',
      'border:1px solid rgba(245,158,11,0.9)',
      'border-radius:5px',
      'background:#1b1f27',
      'color:#fbbf24',
      'font:600 10px/16px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif',
      'text-align:center',
      'cursor:pointer',
      'display:none',
      'align-items:center',
      'justify-content:center',
      'pointer-events:auto',
      'box-shadow:0 2px 6px rgba(0,0,0,0.35)'
    ].join(';')
    badgeLayer.appendChild(badge)
    badgeEls[id] = badge
    return badge
  }

  function syncBadges() {
    Object.keys(mappedIds).forEach(ensureBadge)
    Object.keys(badgeEls).forEach(function (id) {
      if (mappedIds[id]) return
      var badge = badgeEls[id]
      if (badge && badge.parentNode) badge.parentNode.removeChild(badge)
      delete badgeEls[id]
    })
  }

  function positionBadges() {
    Object.keys(badgeEls).forEach(function (id) {
      var badge = badgeEls[id]
      var el = locateElement({ kind: 'data-pm-id', value: id })
      if (!el || !el.isConnected) {
        badge.style.display = 'none'
        return
      }
      var r = el.getBoundingClientRect()
      if (
        r.width <= 0 ||
        r.height <= 0 ||
        r.bottom <= 0 ||
        r.top >= window.innerHeight ||
        r.right <= 0 ||
        r.left >= window.innerWidth ||
        blockedByOverlay(el)
      ) {
        badge.style.display = 'none'
        return
      }
      var size = 18
      var left = Math.min(r.right - size / 2, window.innerWidth - size - 2)
      var top = Math.max(r.top - size / 2, 2)
      if (overlayAt(el, left + size / 2, top + size / 2)) {
        badge.style.display = 'none'
        return
      }
      badge.style.left = Math.max(left, 2) + 'px'
      badge.style.top = top + 'px'
      badge.style.display = 'flex'
    })
  }

  function selectableOf(target) {
    if (!target || target.nodeType !== 1) return null
    if (target.closest && target.closest('.__pm-prd-badge')) return null
    var marked = target.closest ? target.closest('[data-pm-id]') : null
    if (marked) return marked
    if (!target.closest) return null
    return target.closest(
      'button,a[href],input,select,textarea,label,[role="button"],[role="tab"],[role="menuitem"],[role="switch"],[role="checkbox"]'
    )
  }

  function positionLinks() {
    refreshLowZ(false)
    for (var i = 0; i < linkTargets.length; i++) {
      var entry = linkTargets[i]
      if (!entry.el || !entry.el.isConnected) {
        entry.el = locateElement({ kind: 'data-pm-id', value: entry.value })
      }
      if (!entry.el || !entry.el.isConnected) {
        entry.box.style.display = 'none'
        continue
      }
      var r = entry.el.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) {
        entry.box.style.display = 'none'
        continue
      }
      var layer = insideFloating(entry.el) ? linkLayerHigh : linkLayerLow
      if (entry.box.parentNode !== layer) layer.appendChild(entry.box)
      entry.box.style.display = 'block'
      entry.box.style.left = r.left - 2 + 'px'
      entry.box.style.top = r.top - 2 + 'px'
      entry.box.style.width = r.width + 4 + 'px'
      entry.box.style.height = r.height + 4 + 'px'
    }
  }

  function clearLinks() {
    if (lowZTimer) {
      clearInterval(lowZTimer)
      lowZTimer = 0
    }
    linkLayerLow.innerHTML = ''
    linkLayerHigh.innerHTML = ''
    linkTargets = []
    linkLayerLow.style.display = 'none'
    linkLayerHigh.style.display = 'none'
  }

  function showLinks(anchors, focus) {
    clearLinks()
    if (!anchors || !anchors.length) return
    anchors.forEach(function (value) {
      var box = document.createElement('div')
      box.style.position = 'fixed'
      box.style.border = '2px dashed #f59e0b'
      box.style.background = 'rgba(245,158,11,0.07)'
      box.style.borderRadius = '4px'
      box.style.pointerEvents = 'none'
      box.style.display = 'none'
      linkTargets.push({
        value: value,
        el: locateElement({ kind: 'data-pm-id', value: value }),
        box: box
      })
    })
    if (linkTargets.length) {
      refreshLowZ(true)
      linkLayerLow.style.display = 'block'
      linkLayerHigh.style.display = 'block'
      startLowZWatch()
      positionLinks()
      if (focus) {
        for (var i = 0; i < linkTargets.length; i++) {
          var targetEl = linkTargets[i].el
          if (targetEl && targetEl.getBoundingClientRect) {
            var tr = targetEl.getBoundingClientRect()
            var nextTop =
              window.pageYOffset +
              tr.top -
              Math.max(0, (window.innerHeight - tr.height) / 2)
            window.scrollTo({
              top: Math.max(0, nextTop),
              behavior: 'smooth'
            })
            setTimeout(positionLinks, 380)
            break
          }
        }
      }
    }
  }

  function place(box, el) {
    if (!el || blockedByOverlay(el)) {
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

  function scheduleRefresh() {
    if (refreshFrame) return
    refreshFrame = requestAnimationFrame(function () {
      refreshFrame = 0
      positionLinks()
      positionBadges()
      if (!annotate) return
      place(hoverBox, hoverEl)
      place(selectBox, selectedEl)
    })
  }

  document.addEventListener(
    'mouseover',
    function (event) {
      var target = event.target
      if (!target || target.nodeType !== 1) return
      if (!annotate) return
      if (target.id === HOVER_ID || target.id === SELECT_ID) return
      hoverEl = selectableOf(target)
      place(hoverBox, hoverEl)
    },
    true
  )

  document.addEventListener(
    'mouseout',
    function (event) {
      var target = event.target
      var related = event.relatedTarget
      if (
        !related ||
        related.nodeType !== 1 ||
        !target ||
        !target.contains(related)
      ) {
        hoverEl = null
        hoverBox.style.display = 'none'
      }
    },
    true
  )

  document.addEventListener(
    'click',
    function (event) {
      var target = event.target
      if (!target || target.nodeType !== 1) return
      var badge = target.closest
        ? target.closest('.__pm-prd-badge')
        : null
      if (badge) {
        event.preventDefault()
        event.stopPropagation()
        var pmId = badge.getAttribute('data-pm-for') || ''
        if (pmId) {
          post({ source: 'pm-demo', type: 'pm:open-prd', pmId: pmId })
        }
        return
      }
      if (!annotate) return
      if (target.id === HOVER_ID || target.id === SELECT_ID) return
      var owner = selectableOf(target)
      if (!owner) {
        selectedEl = null
        selectBox.style.display = 'none'
        post({ source: 'pm-demo', type: 'pm:clear' })
        return
      }
      event.preventDefault()
      event.stopPropagation()
      selectedEl = owner
      refreshSelected()
      post({
        source: 'pm-demo',
        type: 'pm:select',
        payload: {
          anchor: anchorOf(owner),
          pmId: owner ? owner.getAttribute('data-pm-id') : '',
          tag: owner.tagName.toLowerCase(),
          label: labelOf(owner),
          text: (owner.textContent || '').trim().slice(0, 80)
        }
      })
    },
    true
  )

  window.addEventListener(
    'scroll',
    function () {
      scheduleRefresh()
      post({ source: 'pm-demo', type: 'pm:viewport' })
    },
    true
  )

  window.addEventListener('resize', function () {
    scheduleRefresh()
    post({ source: 'pm-demo', type: 'pm:viewport' })
  })

  if (window.MutationObserver) {
    var observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var target = mutations[i].target
        if (
          target === hoverBox ||
          target === selectBox ||
          target === badgeLayer ||
          (target.closest && target.closest('.__pm-prd-badge')) ||
          target === linkLayerLow ||
          (linkLayerLow.contains && linkLayerLow.contains(target)) ||
          target === linkLayerHigh ||
          (linkLayerHigh.contains && linkLayerHigh.contains(target))
        ) {
          continue
        }
        scheduleRefresh()
        return
      }
    })
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden']
    })
  }

  document.addEventListener('transitionend', scheduleRefresh, true)
  document.addEventListener('animationend', scheduleRefresh, true)

  window.addEventListener('message', function (event) {
    var data = event.data
    if (!data || data.source !== 'pm-workbench') return
    if (data.type === 'pm:mode') {
      annotate = !!data.annotate
      if (!annotate) {
        hoverEl = null
        selectedEl = null
        hoverBox.style.display = 'none'
        selectBox.style.display = 'none'
      }
      scheduleRefresh()
    }
    if (data.type === 'pm:link') {
      showLinks(data.anchors || [], !!data.focus)
    }
    if (data.type === 'pm:map') {
      mappedIds = {}
      ;(data.ids || []).forEach(function (id) {
        mappedIds[id] = true
      })
      syncBadges()
      positionBadges()
      setTimeout(positionBadges, 120)
      setTimeout(positionBadges, 400)
      setTimeout(positionBadges, 1000)
    }
  })

  window.__pmLocate = rectOf
  window.__pmAnchorOf = anchorOf
  window.__pmLink = showLinks

  post({ source: 'pm-demo', type: 'pm:ready' })
})()
