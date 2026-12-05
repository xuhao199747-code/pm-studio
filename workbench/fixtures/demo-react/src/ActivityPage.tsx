const activities = [
  ['2026 春季新品发布会', 'ACT-1024', '进行中', '1,280', '2026-03-12'],
  ['双十一会员专场', 'ACT-1025', '待开始', '640', '2026-11-01'],
  ['年度用户答谢会', 'ACT-1026', '已结束', '2,050', '2026-01-08']
]

export default function ActivityPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <h2 data-pm-id="page-title">活动列表</h2>
          <p>管理当前空间下已创建的全部活动</p>
        </div>
        <span className="tag" data-pm-id="status-tag">
          进行中 · 12 个活动
        </span>
      </div>

      <div className="toolbar">
        <div className="search">
          <span>🔍</span>
          <input data-pm-id="search-input" placeholder="搜索活动名称 / 编号" />
        </div>
        <button className="btn btn-ghost" data-pm-id="btn-export">
          导出
        </button>
        <button className="btn btn-primary" data-pm-id="btn-create">
          + 新建活动
        </button>
      </div>

      <div className="card">
        <table data-pm-id="activity-table">
          <thead>
            <tr>
              <th>活动名称</th>
              <th>编号</th>
              <th>状态</th>
              <th>报名人数</th>
              <th>开始时间</th>
            </tr>
          </thead>
          <tbody>
            {activities.map((row) => (
              <tr key={row[1]}>
                <td>{row[0]}</td>
                <td>{row[1]}</td>
                <td>
                  <span
                    className={
                      'tag ' +
                      (row[2] === '进行中'
                        ? ''
                        : row[2] === '待开始'
                          ? 'pending'
                          : 'closed')
                    }
                  >
                    {row[2]}
                  </span>
                </td>
                <td className="amount">{row[3]}</td>
                <td>{row[4]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
