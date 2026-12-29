import Country from 'country-state-city/lib/country'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { setRegion } from '../../format'
import Icon from '../../kit/Icon'
import { Segmented, Notice, PickerSheet } from '../../kit/settings'
import { accountFor, changeCountry, detectRegion } from '../../onboarding'
import { ACCENTS, CURRENCIES, DATE_FORMATS, FISCAL_YEARS, LANGUAGES, THEMES } from '../../regions'
import { api } from '../../session'
import { Button, Field, LinkText } from '../../ui'
import { createStyles, theme } from '../../theme'

const ALL = Country.getAllCountries()
const pairs = (list) => list.map(([value, label]) => ({ value, label }))
const COUNTRY_OPTIONS = ALL.map((c) => ({ value: c.isoCode, label: `${c.flag} ${c.name}` }))
const DATE_OPTIONS = DATE_FORMATS.map((f) => ({ value: f, label: f }))

const TYPES = {
  BANK: { icon: 'Landmark', tab: 'Bank', name: 'Bank name', example: 'HDFC Savings', balance: 'Balance today' },
  CREDIT_CARD: { icon: 'CreditCard', tab: 'Card', name: 'Card name', example: 'ICICI Amazon Pay', balance: 'Amount due today' },
  WALLET: { icon: 'Wallet', tab: 'Wallet', name: 'Wallet name', example: 'Paytm', balance: 'Balance today' },
  INVESTMENT: { icon: 'TrendingUp', tab: 'Invest', name: 'Investment name', example: 'Zerodha', balance: 'Current value' }
}
const NETWORKS = [['VISA', 'Visa'], ['RUPAY', 'RuPay'], ['MASTERCARD', 'Mastercard']]
const ACCOUNT = { type: 'BANK', name: '', accountNumber: '', balance: '', creditLimit: '', creditCardType: 'VISA', statementDay: '', dueDay: '' }

const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
const start = () => {
  const found = detectRegion({ timeZone: browserZone(), languages: [Intl.DateTimeFormat().resolvedOptions().locale] }, ALL)
  const { detected, ...region } = found
  return { detected, preferences: { language: 'en', theme: 'light', accentColor: 'orange', ...region } }
}

// The web's two onboarding steps: how money should look, then the first account (can be skipped).
export default function Onboarding({ user, onUser, onLogout }) {
  const [begin] = useState(start)
  const [step, setStep] = useState(1)
  const [prefs, setPrefs] = useState(begin.preferences)
  const [account, setAccount] = useState(ACCOUNT)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [chosen, setChosen] = useState([]) // what was picked by hand: a country change leaves these alone

  // finished on the web since this phone last signed in: the saved copy is stale, so catch up instead of asking again
  useEffect(() => {
    api.request('GET', '/users/self-identification').then(async (me) => {
      if (Number(me?.onboardingDone) === 1) { const merged = await api.updateUser({ onboardingDone: 1 }); if (merged) onUser(merged) }
    }).catch(() => {})
  }, [onUser])

  const zones = useMemo(() => (Country.getCountryByCode(prefs.country)?.timezones || []).map((z) => ({ value: z.zoneName, label: `${z.gmtOffsetName} ${z.zoneName}` })), [prefs.country])
  const zone = zones.find((z) => z.value === prefs.timezone)

  const pick = (key) => (value) => { if (['timezone', 'currency', 'dateFormat', 'fiscalYear'].includes(key)) setChosen((c) => [...c, key]); setPrefs((p) => ({ ...p, [key]: value })) }
  const pickCountry = (code) => setPrefs((p) => ({ ...p, ...changeCountry(code, { chosen, timezone: p.timezone, browserZone: browserZone() }, ALL) }))
  const setField = (key) => (value) => { setErrors((e) => ({ ...e, [key]: undefined })); setAccount((a) => ({ ...a, [key]: value })) }
  const digits = (key) => (v) => setField(key)(v.replace(/\D/g, ''))
  const amount = (key) => (v) => setField(key)(v.replace(/[^0-9.]/g, ''))

  const finish = async (newAccount) => {
    setBusy(true)
    setProblem('')
    try {
      await api.request('POST', '/onboarding/complete', { preferences: prefs, account: newAccount })
      const { country, timezone, ...settings } = prefs
      const merged = await api.updateUser({ settings, country, timezone, onboardingDone: 1 })
      setRegion({ currency: prefs.currency, fiscalYear: prefs.fiscalYear, dateFormat: prefs.dateFormat, country, timezone })
      if (merged) onUser(merged)
    } catch (e) {
      setProblem(e.message || 'Could not finish setup. Please try again.')
      setBusy(false)
    }
  }
  const submit = () => {
    const result = accountFor(account)
    if (result.value) return finish(result.value)
    setErrors(result.errors)
  }

  const type = TYPES[account.type]
  const isCard = account.type === 'CREDIT_CARD'
  const row = (label, control) => (<View style={st.row}><Text style={st.label}>{label}</Text>{control}</View>)

  return (
    <ScrollView contentContainerStyle={st.page} keyboardShouldPersistTaps="handled">
      <View style={st.bar}>
        <View style={[st.seg, st.on]} /><View style={[st.seg, step === 2 && st.on]} />
        <Text style={st.step}>Step {step} of 2</Text>
      </View>
      <Text style={st.title}>{step === 1 ? `Welcome, ${user?.firstName || 'there'}` : 'Add your first account'}</Text>
      <Text style={st.sub}>{step === 1 ? 'Two quick steps. First, how should money look?' : 'Where does most of your money move?'}</Text>

      {step === 1 ? (
        <View style={st.body}>
          {!begin.detected && <Text style={st.note}>We could not tell where you are, so we started with India. Change anything below.</Text>}
          {row('Country', <PickerSheet title="Country" value={prefs.country} options={COUNTRY_OPTIONS} searchable onChange={pickCountry} />)}
          {zones.length > 1
            ? row('Time zone', <PickerSheet title="Time zone" value={prefs.timezone} options={zones} onChange={pick('timezone')} />)
            : <Text style={st.note}>Time zone: {zone?.label || prefs.timezone}</Text>}
          {row('Currency', <PickerSheet title="Currency" value={prefs.currency} options={pairs(CURRENCIES)} onChange={pick('currency')} />)}
          {row('Date format', <PickerSheet title="Date format" value={prefs.dateFormat} options={DATE_OPTIONS} onChange={pick('dateFormat')} />)}
          {row('Financial year', <PickerSheet title="Financial year" value={prefs.fiscalYear} options={pairs(FISCAL_YEARS)} onChange={pick('fiscalYear')} />)}
          {row('Language', <PickerSheet title="Language" value={prefs.language} options={pairs(LANGUAGES)} onChange={pick('language')} />)}
          {row('Theme', <Segmented value={prefs.theme} options={THEMES} onChange={pick('theme')} />)}
          <Text style={[st.label, { marginTop: 14 }]}>Accent colour</Text>
          <View style={st.dots}>
            {ACCENTS.map((a) => (
              <Pressable key={a.key} accessibilityRole="button" accessibilityLabel={a.name} accessibilityState={{ selected: prefs.accentColor === a.key }} onPress={() => pick('accentColor')(a.key)} style={[st.dot, { backgroundColor: a.color }, prefs.accentColor === a.key && st.dotOn]} />
            ))}
          </View>
          <Button title="Next" accent onPress={() => setStep(2)} />
        </View>
      ) : (
        <View style={st.body}>
          <View style={st.readyRow}><Icon name="Check" size={14} color={theme.green} /><Text style={st.ready}>A Cash account is already created for you.</Text></View>
          <Segmented value={account.type} options={Object.entries(TYPES).map(([k, t]) => [k, t.tab, t.icon])} onChange={(v) => { setErrors({}); setAccount((a) => ({ ...a, type: v })) }} />
          <View style={{ height: 14 }} />
          <Field label={type.name} placeholder={type.example} maxLength={50} value={account.name} onChangeText={setField('name')} />
          <Err text={errors.name} />
          {(account.type === 'BANK' || isCard) && <><Field label="Last 4 digits" placeholder="1234" maxLength={4} keyboardType="number-pad" value={account.accountNumber} onChangeText={digits('accountNumber')} /><Err text={errors.accountNumber} /></>}
          <Field label={type.balance} keyboardType="decimal-pad" placeholder="0.00" value={account.balance} onChangeText={amount('balance')} />
          <Err text={errors.balance} />
          {isCard && (
            <>
              <Field label="Credit limit" keyboardType="decimal-pad" placeholder="0.00" value={account.creditLimit} onChangeText={amount('creditLimit')} />
              <Err text={errors.creditLimit} />
              {row('Card network', <PickerSheet title="Card network" value={account.creditCardType} options={pairs(NETWORKS)} onChange={setField('creditCardType')} />)}
              <Field label="Statement day" placeholder="1 to 31" maxLength={2} keyboardType="number-pad" value={account.statementDay} onChangeText={digits('statementDay')} />
              <Err text={errors.statementDay} />
              <Field label="Due day" placeholder="1 to 31" maxLength={2} keyboardType="number-pad" value={account.dueDay} onChangeText={digits('dueDay')} />
              <Err text={errors.dueDay} />
            </>
          )}
          <Notice text={problem} tone="error" />
          <Button title="Finish setup" accent busy={busy} onPress={submit} />
          <View style={st.under}>
            <LinkText title="Back" onPress={() => !busy && setStep(1)} />
            <LinkText title="Skip, add it later" onPress={() => !busy && finish(null)} />
          </View>
        </View>
      )}
      <View style={st.out}><LinkText title="Sign out" onPress={onLogout} /></View>
    </ScrollView>
  )
}

const Err = ({ text }) => (text ? <Text style={st.err}>{text}</Text> : null)

const st = createStyles((theme) => ({
  page: { padding: 22, paddingBottom: 48 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  seg: { width: 34, height: 5, borderRadius: 9, backgroundColor: theme.bg5 },
  on: { backgroundColor: theme.accent },
  step: { fontSize: 12, color: theme.text3, marginLeft: 6 },
  title: { fontSize: 24, fontWeight: '700', color: theme.text },
  sub: { color: theme.text2, marginTop: 4, marginBottom: 8 },
  body: { marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 10 },
  label: { fontSize: 15, fontWeight: '600', color: theme.text },
  note: { fontSize: 13, color: theme.text3, marginBottom: 6 },
  readyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  ready: { fontSize: 13, color: theme.green, marginBottom: 12 },
  dots: { flexDirection: 'row', gap: 12, marginTop: 10, marginBottom: 22 },
  dot: { width: 32, height: 32, borderRadius: 16 },
  dotOn: { borderWidth: 3, borderColor: theme.bg2, boxShadow: `0 0 0 2px ${theme.text}` },
  err: { color: theme.red, fontSize: 13, marginTop: -8, marginBottom: 10 },
  under: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  out: { alignItems: 'center', marginTop: 28 }
}))
