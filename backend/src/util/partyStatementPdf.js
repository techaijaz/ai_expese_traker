import PDFDocument from 'pdfkit'

const GROUP = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num = (n) => GROUP.format(n)
// The built-in font draws Latin letters only
const latin = (s) => String(s || '').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '?')
const owes = (n) => (n > 0 ? `Owes you ${num(n)}` : n < 0 ? `You owe ${num(-n)}` : 'Nothing owed')

const COLS = [
    { key: 'day', label: 'Date', x: 40, w: 62, align: 'left' },
    { key: 'note', label: 'Note', x: 106, w: 188, align: 'left' },
    { key: 'gave', label: 'You gave', x: 298, w: 72, align: 'right' },
    { key: 'got', label: 'You got', x: 374, w: 72, align: 'right' },
    { key: 'balance', label: 'Balance', x: 450, w: 105, align: 'right' }
]

/** The statement as a PDF buffer. `info` carries the person's name, tag, period, closing day and today's date. */
export const renderStatementPdf = (statement, info) =>
    new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true })
        const chunks = []
        doc.on('data', (c) => chunks.push(c))
        doc.on('end', () => resolve(Buffer.concat(chunks)))
        doc.on('error', reject)

        doc.fillColor('#111').font('Helvetica-Bold').fontSize(18).text(`Statement: ${latin(info.name)}${info.tag ? ` (${info.tag})` : ''}`, 40, 40)
        doc.font('Helvetica').fontSize(10).fillColor('#555').text(`${info.period} · generated ${info.generated}`, 40, 64)
        if (info.closedNote) doc.text(latin(info.closedNote), 40, 78, { width: 515 })

        // Four figures: where it started, what was added and taken, where it stands
        const boxes = [
            ['Started at', owes(statement.opening), '#111'],
            ['You gave (+)', num(statement.gave), '#0a7a3d'],
            ['You got back (-)', num(statement.got), '#c0312b'],
            ['Left at the end', owes(statement.closing), '#111']
        ]
        const top = info.closedNote ? 102 : 92
        doc.rect(40, top, 515, 48).stroke('#cccccc')
        boxes.forEach(([label, value, color], i) => {
            const x = 40 + i * 128.75
            doc.fillColor('#666').font('Helvetica').fontSize(8).text(label, x + 8, top + 8, { width: 114 })
            doc.fillColor(color).font('Helvetica-Bold').fontSize(10).text(value, x + 8, top + 24, { width: 114 })
        })

        let y = top + 64
        const head = () => {
            doc.rect(40, y - 3, 515, 18).fill('#f1f1f1')
            doc.fillColor('#333').font('Helvetica-Bold').fontSize(8)
            COLS.forEach((c) => doc.text(c.label, c.x, y + 2, { width: c.w, align: c.align }))
            y += 20
        }
        const line = (cells, bold) => {
            doc.fillColor('#111').font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5)
            const note = latin(cells.note)
            const height = Math.max(12, doc.heightOfString(note, { width: COLS[1].w }) + 2)
            if (y + height > doc.page.height - 60) {
                doc.addPage()
                y = 40
                head()
                doc.fillColor('#111').font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5)
            }
            COLS.forEach((c) => doc.text(c.key === 'note' ? note : cells[c.key] ?? '', c.x, y, { width: c.w, align: c.align }))
            y += height
            doc.moveTo(40, y).lineTo(555, y).lineWidth(0.3).stroke('#dddddd')
            y += 2
        }

        head()
        line({ day: info.from || '', note: 'Opening balance', balance: num(statement.opening) }, true)
        statement.rows.forEach((r) =>
            line({ day: r.day, note: r.note, gave: r.gave ? num(r.gave) : '', got: r.got ? num(r.got) : '', balance: num(r.balance) }, false)
        )
        line({ day: info.to || '', note: 'Closing balance', gave: num(statement.gave), got: num(statement.got), balance: num(statement.closing) }, true)

        doc.fillColor('#666').font('Helvetica').fontSize(8)
        doc.text('Balance: above zero they owe you, below zero you owe them. Opening + gave - got = closing.', 40, y + 8, { width: 515 })
        if (statement.unlisted) {
            doc.text(
                `The opening balance includes ${num(statement.unlisted)} that has no entry of its own (for example a bill-split settlement). It cannot be dated, so it sits at the start.`,
                40,
                doc.y + 4,
                { width: 515 }
            )
        }

        const pages = doc.bufferedPageRange()
        for (let i = 0; i < pages.count; i += 1) {
            doc.switchToPage(pages.start + i)
            doc.page.margins.bottom = 0 // the footer sits in the bottom margin, which would otherwise start another page
            doc.fillColor('#888').fontSize(8).text(`Page ${i + 1} of ${pages.count}`, 40, doc.page.height - 36, { width: 515, align: 'right', lineBreak: false })
        }
        doc.end()
    })
