export type TicketStatus = '待受理' | '处理中' | '待确认' | '已关闭'
export type Priority = '高' | '中' | '低'
export type TicketType = '故障' | '咨询' | '需求' | '其他'

export interface TicketLog {
  text: string
  time: string
}

export interface Ticket {
  id: string
  code: string
  title: string
  type: TicketType
  priority: Priority
  status: TicketStatus
  assignee: string
  desc: string
  updatedAt: string
  logs: TicketLog[]
}

export const initialTickets: Ticket[] = [
  {
    id: 't1',
    code: 'TK-20261205-0001',
    title: '登录页验证码收不到',
    type: '故障',
    priority: '高',
    status: '处理中',
    assignee: '张伟',
    desc: '用户反馈登录页点击获取验证码后，60 秒内没有收到短信。',
    updatedAt: '2026-12-05 10:24',
    logs: [{ text: '张伟 受理 · 处理中', time: '2026-12-05 10:24' }]
  },
  {
    id: 't2',
    code: 'TK-20261205-0002',
    title: '导出超过 500 条报错',
    type: '故障',
    priority: '中',
    status: '待受理',
    assignee: '未指派',
    desc: '活动列表勾选 600 条导出时，页面提示「系统繁忙」，没有生成文件。',
    updatedAt: '2026-12-05 09:58',
    logs: [{ text: '陈晨 提交工单', time: '2026-12-05 09:58' }]
  },
  {
    id: 't3',
    code: 'TK-20261205-0003',
    title: '希望列表增加批量关闭',
    type: '需求',
    priority: '低',
    status: '待确认',
    assignee: '李娜',
    desc: '活动结束后需要逐个点关闭，希望能勾选后批量关闭。',
    updatedAt: '2026-12-04 18:12',
    logs: [{ text: '李娜 解决 · 待确认', time: '2026-12-04 18:12' }]
  },
  {
    id: 't4',
    code: 'TK-20261204-0007',
    title: '后台账号权限申请',
    type: '咨询',
    priority: '中',
    status: '已关闭',
    assignee: '王强',
    desc: '新同事需要开通活动配置的编辑权限。',
    updatedAt: '2026-12-04 15:03',
    logs: [{ text: '王强 确认关闭 · 已关闭', time: '2026-12-04 15:03' }]
  }
]

export function statusClass(status: TicketStatus): string {
  return {
    待受理: 'pending',
    处理中: 'processing',
    待确认: 'confirming',
    已关闭: 'closed'
  }[status]
}

export function priorityClass(priority: Priority): string {
  return { 高: 'high', 中: 'mid', 低: 'low' }[priority]
}

export function nowText(): string {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
