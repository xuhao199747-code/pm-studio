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
  var annotate = false
  var linkTargets = []
  var hoverEl = null
  var badgeEls = {}
  var mappedIds = {}
  var mappedLabels = {}
  var capCards = {}
  var activeCapId = ''
  var capEditing = ''
  var capHideTimer = 0
  var capCard = null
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
    if (
      top.closest &&
      top.closest('#__pm_badge_layer, .__pm-cap-card, .__pm-prd-badge')
    ) {
      return false
    }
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
    badge.title = '查看对应流程步骤'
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
    badge.addEventListener('mouseenter', function () {
      showCapCard(id)
    })
    badge.addEventListener('mouseleave', function () {
      scheduleHideCapCard()
    })
    badge.addEventListener('focus', function () {
      showCapCard(id)
    })
    badge.addEventListener('blur', function () {
      scheduleHideCapCard()
    })
    badgeLayer.appendChild(badge)
    badgeEls[id] = badge
    return badge
  }

  function syncBadges() {
    Object.keys(mappedIds).forEach(ensureBadge)
    Object.keys(badgeEls).forEach(function (id) {
      var badge = badgeEls[id]
      if (!badge) return
      badge.title = mappedLabels[id]
        ? '悬停看能力卡 · 点击看流程：' + mappedLabels[id]
        : '悬停看能力卡 · 点击看流程'
    })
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
        if (activeCapId === id) hideCapCard(true)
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
        if (activeCapId === id) hideCapCard(true)
        return
      }
      var size = 18
      var left = Math.min(r.right - size / 2, window.innerWidth - size - 2)
      var top = Math.max(r.top - size / 2, 2)
      if (overlayAt(el, left + size / 2, top + size / 2)) {
        badge.style.display = 'none'
        if (activeCapId === id) hideCapCard(true)
        return
      }
      badge.style.left = Math.max(left, 2) + 'px'
      badge.style.top = top + 'px'
      badge.style.display = 'flex'
    })
  }

  function ensureCapCard() {
    if (capCard) return capCard
    var card = document.createElement('div')
    card.className = '__pm-cap-card'
    card.style.cssText = [
      'position:fixed',
      'z-index:2147483647',
      'display:none',
      'width:300px',
      'max-height:min(360px,calc(100vh - 24px))',
      'overflow:auto',
      'padding:10px',
      'border:1px solid #3b4352',
      'border-radius:9px',
      'background:rgba(24,28,36,0.86)',
      '-webkit-backdrop-filter:blur(10px)',
      'backdrop-filter:blur(10px)',
      'color:#e6e8ee',
      'box-shadow:0 12px 30px rgba(0,0,0,0.45)',
      'font:11.5px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif',
      'pointer-events:auto'
    ].join(';')
    card.addEventListener('mouseenter', function () {
      window.clearTimeout(capHideTimer)
    })
    card.addEventListener('mouseleave', scheduleHideCapCard)
    badgeLayer.appendChild(card)
    capCard = card
    return card
  }

  function textEl(tag, css, text) {
    var node = document.createElement(tag)
    if (css) node.style.cssText = css
    if (text != null) node.textContent = text
    return node
  }

  function cardField(card, label, value) {
    if (!value) return
    var row = textEl('div', 'display:grid;grid-template-columns:34px 1fr;gap:6px;margin-top:5px')
    row.appendChild(textEl('span', 'color:#8b93a3', label))
    row.appendChild(textEl('b', 'font-weight:400;color:#d7dbe4', value))
    card.appendChild(row)
  }

  function cardEditor(card, data, id) {
    var fields = [
      ['supports', '支持'],
      ['trigger', '触发'],
      ['precondition', '前置'],
      ['feedback', '反馈'],
      ['exception', '异常'],
      ['jump', '去向']
    ]
    fields.forEach(function (item) {
      var key = item[0]
      var value = data.fields[key] ? data.fields[key].value : ''
      var row = textEl('label', 'display:grid;grid-template-columns:34px 1fr;align-items:start;gap:6px;margin-top:6px')
      row.appendChild(textEl('span', 'color:#8b93a3;margin-top:4px', item[1]))
      var input = document.createElement('textarea')
      input.setAttribute('data-cap-field', key)
      input.value = value
      input.rows = key === 'supports' ? 2 : 1
      input.style.cssText = [
        'width:100%',
        'min-height:26px',
        'padding:4px 6px',
        'resize:vertical',
        'border:1px solid #343b48',
        'border-radius:5px',
        'background:#11151c',
        'color:#e6e8ee',
        'font:inherit',
        'outline:none'
      ].join(';')
      row.appendChild(input)
      card.appendChild(row)
    })
    var actions = textEl('div', 'display:flex;justify-content:flex-end;gap:6px;margin-top:9px')
    var cancel = textEl('button', 'padding:4px 9px;border:1px solid #3b4352;border-radius:5px;background:#1e232d;color:#c7ccd6;cursor:pointer', '取消')
    cancel.type = 'button'
    cancel.addEventListener('click', function () {
      capEditing = ''
      renderCapCard(id)
    })
    var save = textEl('button', 'padding:4px 9px;border:1px solid #4f8cff;border-radius:5px;background:#2f5fae;color:#fff;cursor:pointer', '保存')
    save.type = 'button'
    save.addEventListener('click', function () {
      var next = {}
      card.querySelectorAll('[data-cap-field]').forEach(function (input) {
        next[input.getAttribute('data-cap-field')] = input.value
      })
      post({
        source: 'pm-demo',
        type: 'pm:cap-save',
        anchor: id,
        fields: next
      })
      capEditing = ''
      hideCapCard(true)
    })
    actions.appendChild(cancel)
    actions.appendChild(save)
    card.appendChild(actions)
  }

  function renderCapCard(id) {
    var data = capCards[id]
    var card = ensureCapCard()
    if (!data) {
      card.style.display = 'none'
      return
    }
    card.innerHTML = ''
    var head = textEl('div', 'display:flex;align-items:flex-start;gap:8px')
    var text = textEl('div', 'min-width:0;flex:1')
    text.appendChild(
      textEl('div', 'font-weight:600;font-size:12.5px;color:#e6e8ee', data.label || id)
    )
    text.appendChild(
      textEl(
        'div',
        'margin-top:2px;color:#768091;font:10px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere',
        id + (data.step ? ' · ' + data.step : '')
      )
    )
    head.appendChild(text)
    var close = textEl('button', 'width:20px;height:20px;padding:0;border:0;border-radius:4px;background:transparent;color:#8b93a3;cursor:pointer;font-size:15px;line-height:18px', '×')
    close.type = 'button'
    close.addEventListener('click', function () {
      hideCapCard(true)
    })
    head.appendChild(close)
    card.appendChild(head)

    if (capEditing === id) {
      cardEditor(card, data, id)
      return
    }

    cardField(card, '支持', data.fields.supports && data.fields.supports.value)
    cardField(card, '触发', data.fields.trigger && data.fields.trigger.value)
    cardField(card, '前置', data.fields.precondition && data.fields.precondition.value)
    cardField(card, '反馈', data.fields.feedback && data.fields.feedback.value)
    cardField(card, '异常', data.fields.exception && data.fields.exception.value)
    cardField(card, '去向', data.fields.jump && data.fields.jump.value)

    var footer = textEl('div', 'display:flex;justify-content:flex-end;margin-top:9px')
    var edit = textEl('button', 'padding:4px 8px;border:1px solid #3b4352;border-radius:5px;background:#1e232d;color:#c7ccd6;cursor:pointer', '编辑')
    edit.type = 'button'
    edit.addEventListener('click', function () {
      capEditing = id
      renderCapCard(id)
      positionCapCard()
    })
    footer.appendChild(edit)
    card.appendChild(footer)
  }

  function positionCapCard() {
    if (!activeCapId || !capCard || capCard.style.display === 'none') return
    var badge = badgeEls[activeCapId]
    if (!badge || badge.style.display === 'none') return
    var r = badge.getBoundingClientRect()
    var rect = capCard.getBoundingClientRect()
    var gap = 6
    var margin = 8
    var maxLeft = Math.max(margin, window.innerWidth - rect.width - margin)
    var left = r.right + gap
    if (left > maxLeft) left = r.left - rect.width - gap
    left = Math.max(margin, Math.min(left, maxLeft))

    var top = r.top
    if (left < r.right && left + rect.width > r.left) {
      top = r.bottom + gap
      if (top + rect.height > window.innerHeight - margin) {
        top = r.top - rect.height - gap
      }
    }
    top = Math.max(margin, Math.min(top, window.innerHeight - rect.height - margin))
    capCard.style.left = left + 'px'
    capCard.style.top = top + 'px'
  }

  function showCapCard(id) {
    if (!capCards[id]) return
    window.clearTimeout(capHideTimer)
    activeCapId = id
    var card = ensureCapCard()
    card.style.display = 'block'
    renderCapCard(id)
    positionCapCard()
  }

  function scheduleHideCapCard() {
    window.clearTimeout(capHideTimer)
    capHideTimer = window.setTimeout(function () {
      hideCapCard(false)
    }, 160)
  }

  function hideCapCard(now) {
    if (!now) {
      var card = capCard
      if (card && card.matches && card.matches(':hover')) return
    }
    window.clearTimeout(capHideTimer)
    activeCapId = ''
    capEditing = ''
    if (capCard) capCard.style.display = 'none'
  }

  function selectableOf(target) {
    if (!target || target.nodeType !== 1) return null
    if (target.closest && target.closest('.__pm-prd-badge')) return null
    if (target.closest && target.closest('.__pm-cap-card')) return null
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
      positionCapCard()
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
      if (target.closest && target.closest('.__pm-cap-card')) return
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
          (target.closest && target.closest('.__pm-cap-card')) ||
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
      mappedLabels = data.labels || {}
      capCards = data.cards || {}
      ;(data.ids || []).forEach(function (id) {
        mappedIds[id] = true
      })
      syncBadges()
      positionBadges()
      if (activeCapId) {
        if (capCards[activeCapId]) {
          renderCapCard(activeCapId)
          positionCapCard()
        } else {
          hideCapCard(true)
        }
      }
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
