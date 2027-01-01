import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { formatAmount } from '../../format'
import { Pill, Row } from '../../kit'
import { bankRowView, bankTotals, notCountedText, peopleRows, peopleTotals, sortLoans } from '../../loansLogic'
import { createStyles, theme } from '../../theme'
import AddEntry from '../AddEntry'
import BankLoanSheet from './BankLoanSheet'
import LoanForm from './LoanForm'
import PayEmi from './PayEmi'
import Prepay from './Prepay'
import { useBankLoans, useLoanDetail, useParties } from './useLoans'

function Tile({ label, value, tone }) {
  return (
    <View style={st.tile}>
      <Text style={st.tileLabel}>{label}</Text>
      <Text style={[st.tileValue, tone && { color: theme[tone] }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  )
}

// A list that loads, fails and refreshes on its own. `list.data` is undefined until the first answer.
function ListState({ list, what, empty, size = (d) => d.length, children }) {
  const known = Array.isArray(list.data)
  if (!known && !list.error) return <View accessibilityLabel="Loading" style={st.loading} />
  if (!known) {
    return (
      <View style={st.message}>
        <Text style={st.messageText}>{`Could not load ${what}.`}</Text>
        <Pressable accessibilityRole="button" onPress={list.load} style={({ pressed }) => [st.button, pressed && st.pressed]}><Text style={st.buttonText}>Try again</Text></Pressable>
      </View>
    )
  }
  return (
    <>
      {list.error ? (
        <View style={st.strip}>
          <Text accessibilityRole="alert" style={st.stripText}>{`Could not refresh ${what}.`}</Text>
          <Pressable accessibilityRole="button" onPress={list.load} style={({ pressed }) => [st.button, pressed && st.pressed]}><Text style={st.buttonText}>Try again</Text></Pressable>
        </View>
      ) : null}
      {size(list.data) === 0 ? <Text style={st.empty}>{empty}</Text> : children(list.data)}
    </>
  )
}

export default function Loans() {
  const parties = useParties()
  const loans = useBankLoans()
  const [openId, setOpenId] = useState('')
  const [action, setAction] = useState(null) // 'pay' | 'prepay' | 'edit' | 'add' | 'lend' for the loan open (or a new one)
  const detail = useLoanDetail(openId)

  const people = Array.isArray(parties.data) ? parties.data : null
  const banks = Array.isArray(loans.data) ? loans.data : null
  const pTotals = people ? peopleTotals(people) : null
  const bTotals = banks ? bankTotals(banks) : null
  const notCounted = pTotals ? notCountedText(pTotals, formatAmount) : ''
  const back = () => setAction(null) // the loan's own sheet shows again

  return (
    <View style={st.page}>
      <View style={st.card}>
        <View style={st.tiles}>
          <Tile label="Others owe you" value={pTotals ? formatAmount(pTotals.owedToYou, 0) : '—'} tone="green" />
          <Tile label="You owe people" value={pTotals ? formatAmount(pTotals.youOwe, 0) : '—'} tone="red" />
        </View>
        <View style={st.tiles}>
          <Tile label="Bank loans left" value={bTotals ? formatAmount(bTotals.left, 0) : '—'} />
          <Tile label="EMIs a month" value={bTotals ? formatAmount(bTotals.emis, 0) : '—'} />
        </View>
        {notCounted ? <Text style={st.notCounted}>{notCounted}</Text> : null}
        <View style={st.tiles}>
          <Pressable accessibilityRole="button" onPress={() => setAction('lend')} style={({ pressed }) => [st.add, pressed && st.pressed]}><Text style={st.addText}>+ Lend or borrow</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={() => setAction('add')} style={({ pressed }) => [st.add, pressed && st.pressed]}><Text style={st.addText}>+ Bank loan</Text></Pressable>
        </View>
      </View>

      <View style={st.card}>
        <Text style={st.headTitle}>People</Text>
        <ListState list={parties} what="the people" empty="No one owes you and you owe no one." size={(d) => peopleRows(d, formatAmount).length}>
          {(data) => peopleRows(data, formatAmount).map((r, i) => (
            <Row key={r.publicId} first={i === 0} mark={r.name.slice(0, 1).toUpperCase()} tone={r.badge ? 'later' : 'soon'} title={r.name}
              right={<View style={st.right}><Text style={[st.rightMain, { color: theme[r.tone] }]}>{r.amount}</Text>{r.badge ? <Pill tone="later">{r.badge}</Pill> : null}</View>}>
              <Text style={st.line} numberOfLines={1}>{r.line}</Text>
            </Row>
          ))}
        </ListState>
      </View>

      <View style={st.card}>
        <Text style={st.headTitle}>Bank loans</Text>
        <ListState list={loans} what="your bank loans" empty="No bank loans. Add one to see its EMIs here and on the Dashboard.">
          {(data) => sortLoans(data).map((loan, i) => {
            const v = bankRowView(loan, formatAmount)
            return (
              <Row key={loan.publicId} first={i === 0} mark="Landmark" tone={v.late ? 'late' : 'soon'} title={v.title} onPress={() => setOpenId(loan.publicId)}
                right={<View style={st.right}><Text style={st.rightMain}>{v.amount}</Text>{v.closed ? <Pill tone="later">Paid off</Pill> : v.late ? <Pill tone="late">Late</Pill> : <Text style={st.rightSub}>{v.sub}</Text>}</View>}>
                <Text style={st.line} numberOfLines={1}>{v.line}</Text>
                {v.closed ? null : <View style={st.bar}><View style={[st.fill, { width: `${v.progress}%` }]} /></View>}
              </Row>
            )
          })}
        </ListState>
      </View>

      <BankLoanSheet key={openId} loanId={openId} detail={detail} hidden={action !== null} onClose={() => { setOpenId(''); setAction(null) }}
        onPay={() => setAction('pay')} onPrepay={() => setAction('prepay')} onEdit={() => setAction('edit')} onRemoved={() => setOpenId('')} />
      {action === 'pay' ? <PayEmi loanId={openId} onClose={back} /> : null}
      {action === 'prepay' && detail.data ? <Prepay loan={detail.data.loan} schedule={detail.data.schedule} onClose={back} /> : null}
      {action === 'edit' && detail.data ? <LoanForm loan={detail.data.loan} schedule={detail.data.schedule} onClose={back} onSaved={back} /> : null}
      {action === 'add' ? <LoanForm onClose={back} onSaved={back} /> : null}
      <AddEntry visible={action === 'lend'} initialTab="debt" onClose={back} onSaved={back} />
    </View>
  )
}

const st = createStyles((theme) => ({
  page: { gap: 12 },
  card: { backgroundColor: theme.bg2, borderRadius: theme.radius.card, borderWidth: 1, borderColor: theme.border, padding: 16 },
  headTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 8 },
  tile: { flex: 1, backgroundColor: theme.bg3, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 9 },
  tileLabel: { fontSize: 12, color: theme.text3 },
  tileValue: { fontSize: 16, fontWeight: '700', color: theme.text },
  notCounted: { fontSize: 12, color: theme.text3, marginTop: 8 },
  add: { flex: 1, minHeight: 44, borderRadius: 999, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  addText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  loading: { height: 72, borderRadius: 16, backgroundColor: theme.bg3, marginTop: 12 },
  message: { alignItems: 'center', paddingVertical: 20, gap: 8 },
  messageText: { fontSize: 14, color: theme.text3, textAlign: 'center' },
  empty: { fontSize: 14, color: theme.text3, textAlign: 'center', paddingVertical: 20 },
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 8 },
  stripText: { flex: 1, fontSize: 13, color: theme.red },
  button: { minHeight: 40, paddingHorizontal: 18, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 14, fontWeight: '700', color: theme.text },
  line: { fontSize: 13, color: theme.text3 },
  right: { alignItems: 'flex-end', gap: 2 },
  rightMain: { fontSize: 14, fontWeight: '700', color: theme.text },
  rightSub: { fontSize: 12, fontWeight: '600', color: theme.text3 },
  bar: { height: 5, borderRadius: 3, backgroundColor: theme.bg3, marginTop: 6, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3, backgroundColor: theme.green },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
