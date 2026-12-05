import { useEffect, useMemo, useState } from 'react'
import {
  initialTickets,
  nowText,
  priorityClass,
  statusClass,
  type Priority,
  type Ticket,
  type TicketType
} from './data'

interface FormState {
  title: string
  desc: string
  type: TicketType
  priority: Priority
}

const EMPTY_FORM: FormState = {
  title: '',
  desc: '',
  type: '咨询',
  priority: '中'
}

export default function TicketPage() {
  const [tickets, setTickets] = useState<Ticket[]>(initialTickets)
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [errors, setErrors] = useState<{ title?: string; desc?: string }>({})
  const [note, setNote] = useState('')
  const [toast, setToast] = useState('')
  const [seq, setSeq] = useState(4)

  const current = tickets.find((ticket) => ticket.id === openId) ?? null

  const visible = useMemo(() => {
    const key = keyword.trim().toLowerCase()
    return tickets.filter((ticket) => {
      const hitKey =
        !key ||
        ticket.title.toLowerCase().includes(key) ||
        ticket.code.toLowerCase().includes(key)
      const hitStatus = !status || ticket.status === status
      const hitPriority = !priority || ticket.priority === priority
      return hitKey && hitStatus && hitPriority
    })
  }, [tickets, keyword, status, priority])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const state = new URLSearchParams(window.location.search).get('s')
    if (state === 'new') setCreating(true)
    if (state === 'detail') setOpenId(initialTickets[0]?.id ?? null)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setCreating(false)
      setOpenId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function openDetail(ticket: Ticket) {
    setOpenId(ticket.id)
    setNote('')
  }

  function updateCurrent(patch: Partial<Ticket>, logText: string) {
    if (!current) return
    const time = nowText()
    setTickets((prev) =>
      prev.map((ticket) =>
        ticket.id === current.id
          ? {
              ...ticket,
              ...patch,
              updatedAt: time,
              logs: [{ text: logText, time }, ...ticket.logs]
            }
          : ticket
      )
    )
  }

  function accept() {
    updateCurrent({ status: '处理中', assignee: '张伟' }, '张伟 受理 · 处理中')
    setToast('已受理，工单进入处理中')
  }

  function resolve() {
    if (note.trim().length < 10) {
      setToast('处理说明至少 10 个字')
      return
    }
    updateCurrent({ status: '待确认' }, '张伟 解决 · 待确认')
    setToast('已解决，等待提交人确认')
  }

  function closeTicket() {
    updateCurrent({ status: '已关闭' }, '陈晨 确认关闭 · 已关闭')
    setToast('工单已关闭')
  }

  function reject() {
    updateCurrent({ status: '处理中' }, '陈晨 打回 · 处理中')
    setToast('已打回，工单回到处理中')
  }

  function reopen() {
    updateCurrent({ status: '处理中' }, '陈晨 重新打开 · 处理中')
    setToast('工单已重新打开')
  }

  function submitCreate() {
    const nextErrors: { title?: string; desc?: string } = {}
    const title = form.title.trim()
    const desc = form.desc.trim()

    if (title.length < 2 || title.length > 60) {
      nextErrors.title = '标题需要 2–60 个字'
    }
    if (desc.length < 10 || desc.length > 2000) {
      nextErrors.desc = '描述需要 10–2000 个字'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    const order = seq + 1
    setSeq(order)
    const code = `TK-20261205-${String(order).padStart(4, '0')}`
    const time = nowText()
    const ticket: Ticket = {
      id: `t-${Date.now()}`,
      code,
      title,
      desc,
      type: form.type,
      priority: form.priority,
      status: '待受理',
      assignee: '未指派',
      updatedAt: time,
      logs: [{ text: '陈晨 提交工单', time }]
    }

    setTickets((prev) => [ticket, ...prev])
    setCreating(false)
    setForm(EMPTY_FORM)
    setErrors({})
    setToast(`工单已提交：${code}`)
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2 data-pm-id="ticket-page-title">工单中心</h2>
          <p>统一受理和跟踪问题，每条工单都有编号和负责人</p>
        </div>
        <button
          className="btn btn-primary"
          data-pm-id="btn-new-ticket"
          onClick={() => setCreating(true)}
        >
          + 新建工单
        </button>
      </div>

      <div className="toolbar">
        <div className="search">
          <span>🔍</span>
          <input
            data-pm-id="ticket-search"
            placeholder="搜索工单编号 / 标题"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
        </div>
        <select
          data-pm-id="filter-status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">全部状态</option>
          <option value="待受理">待受理</option>
          <option value="处理中">处理中</option>
          <option value="待确认">待确认</option>
          <option value="已关闭">已关闭</option>
        </select>
        <select
          data-pm-id="filter-priority"
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
        >
          <option value="">全部优先级</option>
          <option value="高">高</option>
          <option value="中">中</option>
          <option value="低">低</option>
        </select>
      </div>

      <div className="card">
        <table data-pm-id="ticket-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>标题</th>
              <th>类型</th>
              <th>优先级</th>
              <th>状态</th>
              <th>处理人</th>
              <th>更新时间</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((ticket) => (
              <tr
                key={ticket.id}
                data-pm-id={`ticket-row-${ticket.code}`}
                onClick={() => openDetail(ticket)}
              >
                <td className="code">{ticket.code}</td>
                <td>{ticket.title}</td>
                <td>{ticket.type}</td>
                <td>
                  <span className={'tag ' + priorityClass(ticket.priority)}>
                    {ticket.priority}
                  </span>
                </td>
                <td>
                  <span className={'tag ' + statusClass(ticket.status)}>
                    {ticket.status}
                  </span>
                </td>
                <td>{ticket.assignee}</td>
                <td>{ticket.updatedAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <div className="empty">没有匹配的工单</div>}
      </div>

      {current && (
        <aside className="drawer open" data-pm-id="ticket-detail">
          <div className="drawer-head">
            <button className="drawer-close" onClick={() => setOpenId(null)}>
              ×
            </button>
            <div className="code">{current.code}</div>
            <h3>{current.title}</h3>
            <span
              className={'tag ' + statusClass(current.status)}
              data-pm-id="detail-status"
            >
              {current.status}
            </span>
          </div>
          <div className="drawer-body">
            <div className="meta">
              <div>
                <span>类型</span>
                <b>{current.type}</b>
              </div>
              <div>
                <span>优先级</span>
                <b>{current.priority}</b>
              </div>
              <div>
                <span>提交人</span>
                <b>陈晨</b>
              </div>
              <div>
                <span>处理人</span>
                <b>{current.assignee}</b>
              </div>
              <div>
                <span>创建时间</span>
                <b>2026-12-05 09:58</b>
              </div>
              <div>
                <span>更新时间</span>
                <b>{current.updatedAt}</b>
              </div>
            </div>
            <div className="section-title">问题描述</div>
            <div className="desc">{current.desc}</div>
            <div className="section-title">处理记录</div>
            <ul className="timeline">
              {current.logs.map((log, index) => (
                <li key={`${log.time}-${index}`}>
                  <b>{log.text}</b>
                  {log.time}
                </li>
              ))}
            </ul>
          </div>
          <div className="drawer-foot">
            {(current.status === '处理中' || current.status === '待确认') && (
              <textarea
                data-pm-id="detail-note"
                placeholder="处理说明（解决时必填，10–1000 字）"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            )}
            <div className="actions" data-pm-id="detail-actions">
              {current.status === '待受理' && (
                <button
                  className="btn btn-sm btn-primary"
                  data-pm-id="action-accept"
                  onClick={accept}
                >
                  受理
                </button>
              )}
              {current.status === '处理中' && (
                <button
                  className="btn btn-sm btn-primary"
                  data-pm-id="action-resolve"
                  onClick={resolve}
                >
                  解决
                </button>
              )}
              {current.status === '待确认' && (
                <>
                  <button
                    className="btn btn-sm btn-ghost"
                    data-pm-id="action-reject"
                    onClick={reject}
                  >
                    打回
                  </button>
                  <button
                    className="btn btn-sm btn-primary"
                    data-pm-id="action-close"
                    onClick={closeTicket}
                  >
                    确认关闭
                  </button>
                </>
              )}
              {current.status === '已关闭' && (
                <button
                  className="btn btn-sm btn-ghost"
                  data-pm-id="action-reopen"
                  onClick={reopen}
                >
                  重新打开
                </button>
              )}
            </div>
          </div>
        </aside>
      )}

      {creating && (
        <div className="mask open" onClick={() => setCreating(false)}>
          <div
            className="modal"
            data-pm-id="modal-new-ticket"
            onClick={(event) => event.stopPropagation()}
          >
            <h3>新建工单</h3>
            <div className="form-row">
              <label>标题</label>
              <input
                data-pm-id="field-title"
                placeholder="一句话说明问题"
                value={form.title}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, title: event.target.value }))
                }
              />
              {errors.title && <div className="error">{errors.title}</div>}
            </div>
            <div className="form-row">
              <label>描述</label>
              <textarea
                data-pm-id="field-desc"
                placeholder="复现步骤、影响范围、期望结果"
                value={form.desc}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, desc: event.target.value }))
                }
              />
              {errors.desc && <div className="error">{errors.desc}</div>}
            </div>
            <div className="form-grid">
              <div className="form-row">
                <label>工单类型</label>
                <select
                  data-pm-id="field-type"
                  value={form.type}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      type: event.target.value as TicketType
                    }))
                  }
                >
                  <option>咨询</option>
                  <option>故障</option>
                  <option>需求</option>
                  <option>其他</option>
                </select>
              </div>
              <div className="form-row">
                <label>优先级</label>
                <select
                  data-pm-id="field-priority"
                  value={form.priority}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      priority: event.target.value as Priority
                    }))
                  }
                >
                  <option>中</option>
                  <option>高</option>
                  <option>低</option>
                </select>
              </div>
            </div>
            <div className="modal-foot">
              <button
                className="btn btn-ghost"
                data-pm-id="btn-cancel-ticket"
                onClick={() => setCreating(false)}
              >
                取消
              </button>
              <button
                className="btn btn-primary"
                data-pm-id="btn-submit-ticket"
                onClick={submitCreate}
              >
                提交
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast show">{toast}</div>}
    </>
  )
}
