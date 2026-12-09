import {
  CAPABILITY_FIELDS,
  type CapabilityAnnotation,
  type CapabilityFieldKey
} from './capabilities'

export default function CapabilityPanel({
  capabilities,
  anchors,
  editable,
  open,
  onChange
}: {
  capabilities: CapabilityAnnotation[]
  anchors: string[]
  editable: boolean
  open: boolean
  onChange: (
    anchor: string,
    fields: Partial<Record<CapabilityFieldKey, string>>
  ) => void
}) {
  const anchorSet = new Set(anchors)
  const items = capabilities.filter((item) => anchorSet.has(item.anchor))
  if (!items.length) return null

  return (
    <section className="cap-panel">
      <div className="cap-panel-head">
        <span>元素能力</span>
        <span className="cap-count">{items.length}</span>
      </div>
      <div className="cap-grid">
        {items.map((item) => {
          const manual = CAPABILITY_FIELDS.some(
            (field) => item[field.key]?.source === 'manual'
          )
          return (
            <details
              className="cap-card"
              key={item.anchor}
              open={open}
            >
              <summary>
                <span className="cap-title">
                  {item.elementLabel || item.anchor}
                </span>
                <code>{item.anchor}</code>
                <span
                  className={
                    manual ? 'cap-source manual' : 'cap-source auto'
                  }
                >
                  {manual ? '手改' : '自动'}
                </span>
              </summary>
              <div className="cap-fields">
                {CAPABILITY_FIELDS.map((field) => {
                  const value = item[field.key]
                  return (
                    <label className="cap-field" key={field.key}>
                      <span>{field.label}</span>
                      {editable ? (
                        <textarea
                          rows={field.key === 'supports' ? 2 : 1}
                          value={value?.value || ''}
                          onChange={(event) =>
                            onChange(item.anchor, {
                              [field.key]: event.target.value
                            })
                          }
                        />
                      ) : (
                        <b>{value?.value || '-'}</b>
                      )}
                    </label>
                  )
                })}
                <div className="cap-meta">
                  {item.flowId ? `${item.flowId} · ${item.step || '-'}` : '-'}
                </div>
              </div>
            </details>
          )
        })}
      </div>
    </section>
  )
}
