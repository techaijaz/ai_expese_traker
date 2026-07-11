import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, Handshake, Landmark, ArrowUpRight, ArrowDownLeft, Trash2, ShieldAlert, Sparkles, Check } from 'lucide-react-native';
import useLoans from '../src/hooks/useLoans';
import PartyService from '../src/services/PartyService';
import AccountService from '../src/services/AccountService';
import Button from '../src/components/common/Button';
import Input from '../src/components/common/Input';

export default function LoansScreen() {
  const router = useRouter();
  const {
    personalLoans,
    formalLoans,
    isLoading,
    addPersonalLoan,
    settlePersonalLoan,
    deletePersonalLoan,
    addFormalLoan,
    payEMI,
    prepay,
    simulatePrepayment,
    deleteFormalLoan,
  } = useLoans();

  const [activeTab, setActiveTab] = useState('personal'); // personal, formal

  // Common metadata
  const [parties, setParties] = useState([]);
  const [accounts, setAccounts] = useState([]);

  // Form Toggles
  const [showAddPersonalForm, setShowAddPersonalForm] = useState(false);
  const [showAddFormalForm, setShowAddFormalForm] = useState(false);

  // Modals for actions
  const [activeFormalLoan, setActiveFormalLoan] = useState(null);
  const [payEmiModalVisible, setPayEmiModalVisible] = useState(false);
  const [prepayModalVisible, setPrepayModalVisible] = useState(false);
  const [simulationModalVisible, setSimulationModalVisible] = useState(false);

  // Form Inputs: Personal
  const [personalAmount, setPersonalAmount] = useState('');
  const [personalType, setPersonalType] = useState('borrow'); // borrow, lend
  const [partyId, setPartyId] = useState('');
  const [newPartyName, setNewPartyName] = useState('');
  const [description, setDescription] = useState('');

  // Form Inputs: Formal
  const [bankName, setBankName] = useState('');
  const [principal, setPrincipal] = useState('');
  const [interestRate, setInterestRate] = useState('');
  const [tenure, setTenure] = useState(''); // in months
  const [emi, setEmi] = useState('');

  // Transaction Inputs
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [transactionAmount, setTransactionAmount] = useState('');
  const [simulationAmount, setSimulationAmount] = useState('');
  const [simulationResult, setSimulationResult] = useState(null);

  const fetchMetadata = async () => {
    const [partiesRes, accRes] = await Promise.all([
      PartyService.getAll(),
      AccountService.getAll(),
    ]);
    if (partiesRes.success && partiesRes.data) {
      setParties(partiesRes.data);
      if (partiesRes.data.length > 0) setPartyId(String(partiesRes.data[0].id));
    }
    if (accRes.success && accRes.data) {
      setAccounts(accRes.data);
      if (accRes.data.length > 0) setSelectedAccountId(String(accRes.data[0].id));
    }
  };

  useEffect(() => {
    fetchMetadata();
  }, []);

  const handleAddPersonal = async () => {
    let finalPartyId = partyId;

    if (newPartyName.trim()) {
      const res = await PartyService.create({ name: newPartyName.trim() });
      if (res.success) {
        finalPartyId = res.data.id;
        await fetchMetadata();
      } else {
        Alert.alert('Error', 'Failed to create party member');
        return;
      }
    }

    if (!personalAmount.trim() || isNaN(Number(personalAmount)) || !finalPartyId) {
      Alert.alert('Validation', 'Please enter a valid amount and contact');
      return;
    }

    const res = await addPersonalLoan({
      amount: Number(personalAmount),
      type: personalType,
      partyId: Number(finalPartyId),
      description: description.trim(),
    });

    if (res.success) {
      Alert.alert('Success', 'Personal debt recorded!');
      setPersonalAmount('');
      setNewPartyName('');
      setDescription('');
      setShowAddPersonalForm(false);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleAddFormal = async () => {
    if (!bankName.trim() || !principal.trim() || !interestRate.trim() || !tenure.trim() || !emi.trim()) {
      Alert.alert('Validation', 'Please fill all inputs');
      return;
    }

    const res = await addFormalLoan({
      bankName: bankName.trim(),
      loanAmount: Number(principal),
      interestRate: Number(interestRate),
      tenureMonths: Number(tenure),
      emiAmount: Number(emi),
      startDate: new Date().toISOString(),
    });

    if (res.success) {
      Alert.alert('Success', 'Bank loan registered!');
      setBankName('');
      setPrincipal('');
      setInterestRate('');
      setTenure('');
      setEmi('');
      setShowAddFormalForm(false);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handlePayEmi = async () => {
    if (!selectedAccountId || !transactionAmount.trim() || isNaN(Number(transactionAmount))) {
      Alert.alert('Validation', 'Please input valid amount and select account');
      return;
    }
    const res = await payEMI({
      loanId: activeFormalLoan.id,
      amount: Number(transactionAmount),
      accountId: Number(selectedAccountId),
      date: new Date().toISOString(),
    });
    if (res.success) {
      Alert.alert('Success', 'EMI payment logged successfully!');
      setPayEmiModalVisible(false);
      setTransactionAmount('');
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handlePrepay = async () => {
    if (!selectedAccountId || !transactionAmount.trim() || isNaN(Number(transactionAmount))) {
      Alert.alert('Validation', 'Please input valid amount and select account');
      return;
    }
    const res = await prepay({
      loanId: activeFormalLoan.id,
      amount: Number(transactionAmount),
      accountId: Number(selectedAccountId),
      date: new Date().toISOString(),
    });
    if (res.success) {
      Alert.alert('Success', 'Prepayment logged successfully!');
      setPrepayModalVisible(false);
      setTransactionAmount('');
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleSimulate = async () => {
    if (!simulationAmount.trim() || isNaN(Number(simulationAmount))) {
      Alert.alert('Validation', 'Enter simulation amount');
      return;
    }
    const res = await simulatePrepayment(activeFormalLoan.id, Number(simulationAmount));
    if (res.success) {
      setSimulationResult(res.data);
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const formatAmount = (val) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Calculations for summaries
  const totalBorrowed = personalLoans
    .filter((l) => l.type === 'borrow' && !l.isSettled)
    .reduce((sum, curr) => sum + (Number(curr.amount) || 0), 0);

  const totalLent = personalLoans
    .filter((l) => l.type === 'lend' && !l.isSettled)
    .reduce((sum, curr) => sum + (Number(curr.amount) || 0), 0);

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        {/* Header */}
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
          <TouchableOpacity onPress={() => router.back()} className="p-1">
            <ArrowLeft size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text className="text-lg font-black text-text uppercase tracking-wider">
            Loans & Debts
          </Text>
          <View className="w-8" />
        </View>

        {/* Tab Headers */}
        <View className="flex-row border-b border-border bg-surface">
          <TouchableOpacity
            onPress={() => setActiveTab('personal')}
            className={`flex-1 py-4 items-center border-b-2 ${
              activeTab === 'personal' ? 'border-accent' : 'border-transparent'
            }`}
          >
            <Text className={`text-xs font-black uppercase tracking-wider ${activeTab === 'personal' ? 'text-accent' : 'text-text3'}`}>
              Personal Debts
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setActiveTab('formal')}
            className={`flex-1 py-4 items-center border-b-2 ${
              activeTab === 'formal' ? 'border-accent' : 'border-transparent'
            }`}
          >
            <Text className={`text-xs font-black uppercase tracking-wider ${activeTab === 'formal' ? 'text-accent' : 'text-text3'}`}>
              Bank Loans (EMI)
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
          {/* TAB 1: PERSONAL DEBTS */}
          {activeTab === 'personal' && (
            <View>
              {/* Summary */}
              <View className="flex-row gap-3 mb-5">
                <View className="flex-1 bg-red/10 border border-red/20 rounded-xl p-4 items-center">
                  <Text className="text-[9px] uppercase tracking-widest text-red font-black mb-1">
                    Owed (You Borrowed)
                  </Text>
                  <Text className="text-lg font-black text-red">
                    {formatAmount(totalBorrowed)}
                  </Text>
                </View>
                <View className="flex-1 bg-green/10 border border-green/20 rounded-xl p-4 items-center">
                  <Text className="text-[9px] uppercase tracking-widest text-green font-black mb-1">
                    Receivable (You Lent)
                  </Text>
                  <Text className="text-lg font-black text-green">
                    {formatAmount(totalLent)}
                  </Text>
                </View>
              </View>

              {/* Add form toggle */}
              <Button
                variant={showAddPersonalForm ? 'primary' : 'outline'}
                size="sm"
                className="mb-5"
                onPress={() => setShowAddPersonalForm(!showAddPersonalForm)}
                icon={<PlusCircle size={14} color="#FFF" />}
              >
                Log Loan / Debt
              </Button>

              {showAddPersonalForm && (
                <View className="bg-surface border border-border rounded-2xl p-4 mb-5">
                  <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                    Log Debt Record
                  </Text>

                  <Input
                    label="Amount"
                    placeholder="0"
                    keyboardType="numeric"
                    value={personalAmount}
                    onChangeText={setPersonalAmount}
                  />

                  {/* Borrow/Lend Type selector */}
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                    Are you borrowing or lending?
                  </Text>
                  <View className="flex-row gap-3 mb-4">
                    <Button
                      variant={personalType === 'borrow' ? 'destructive' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onPress={() => setPersonalType('borrow')}
                      icon={<ArrowUpRight size={12} color="#FFF" />}
                    >
                      Borrowing
                    </Button>
                    <Button
                      variant={personalType === 'lend' ? 'primary' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onPress={() => setPersonalType('lend')}
                      icon={<ArrowDownLeft size={12} color="#FFF" />}
                    >
                      Lending
                    </Button>
                  </View>

                  {/* Party Member */}
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                    Select Contact
                  </Text>
                  {parties.length > 0 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
                      <View className="flex-row gap-2">
                        {parties.map((p) => (
                          <Button
                            key={p.id}
                            variant={String(p.id) === partyId ? 'primary' : 'outline'}
                            size="sm"
                            onPress={() => setPartyId(String(p.id))}
                          >
                            {p.name}
                          </Button>
                        ))}
                      </View>
                    </ScrollView>
                  )}

                  <Input
                    label="Or Add New Contact Name"
                    placeholder="Friend's name..."
                    value={newPartyName}
                    onChangeText={setNewPartyName}
                  />

                  <Input
                    label="Memo / Description"
                    placeholder="Why this was borrowed/lent?"
                    value={description}
                    onChangeText={setDescription}
                  />

                  <Button onPress={handleAddPersonal} loading={isLoading} size="md">
                    Log Debt
                  </Button>
                </View>
              )}

              {/* Debt list */}
              <Text className="text-xs font-black text-text3 uppercase tracking-widest mb-3 ml-1">
                Active Debt Ledger
              </Text>
              {personalLoans.length === 0 ? (
                <View className="bg-surface border border-border rounded-xl p-8 items-center">
                  <Text className="text-text3 text-xs">No debt entries found</Text>
                </View>
              ) : (
                personalLoans.map((loan) => {
                  const isBorrow = loan.type === 'borrow';
                  return (
                    <View
                      key={loan.id}
                      style={{ opacity: loan.isSettled ? 0.5 : 1 }}
                      className="flex-row items-center bg-surface border border-border rounded-xl px-4 py-3 mb-2"
                    >
                      <View className={`w-10 h-10 rounded-xl items-center justify-center mr-3 ${isBorrow ? 'bg-red/10' : 'bg-green/10'}`}>
                        {isBorrow ? (
                          <ArrowUpRight size={18} color="#EF4444" />
                        ) : (
                          <ArrowDownLeft size={18} color="#22C55E" />
                        )}
                      </View>
                      <View className="flex-1 mr-2">
                        <Text className="text-sm font-bold text-text">
                          {loan.partyName || 'Unknown Contact'}
                        </Text>
                        <Text className="text-[9px] text-text3 uppercase tracking-wider mt-0.5" numberOfLines={1}>
                          {loan.description || (isBorrow ? 'Borrowed' : 'Lent')}
                        </Text>
                      </View>
                      <View className="items-end mr-3">
                        <Text className={`text-sm font-black ${isBorrow ? 'text-red' : 'text-green'}`}>
                          {isBorrow ? '-' : '+'}
                          {formatAmount(loan.amount)}
                        </Text>
                        {loan.isSettled && (
                          <Text className="text-[8px] uppercase tracking-wider text-green font-black mt-0.5">
                            Settled
                          </Text>
                        )}
                      </View>
                      {!loan.isSettled && (
                        <View className="flex-row items-center gap-2">
                          <TouchableOpacity
                            onPress={() => settlePersonalLoan(loan.id)}
                            className="bg-green/10 border border-green/20 p-2 rounded-lg"
                          >
                            <Check size={14} color="#22C55E" />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              Alert.alert('Delete Debt', 'Delete this record permanent?', [
                                { text: 'Cancel' },
                                { text: 'Delete', style: 'destructive', onPress: () => deletePersonalLoan(loan.id) },
                              ]);
                            }}
                            className="bg-red/10 border border-red/20 p-2 rounded-lg"
                          >
                            <Trash2 size={14} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* TAB 2: FORMAL LOANS */}
          {activeTab === 'formal' && (
            <View>
              {/* Add form toggle */}
              <Button
                variant={showAddFormalForm ? 'primary' : 'outline'}
                size="sm"
                className="mb-5"
                onPress={() => setShowAddFormalForm(!showAddFormalForm)}
                icon={<PlusCircle size={14} color="#FFF" />}
              >
                Register Bank Loan
              </Button>

              {showAddFormalForm && (
                <View className="bg-surface border border-border rounded-2xl p-4 mb-5">
                  <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                    Bank Loan Information
                  </Text>
                  <Input
                    label="Bank Name"
                    placeholder="SBI Home Loan, HDFC Car Loan..."
                    value={bankName}
                    onChangeText={setBankName}
                  />
                  <Input
                    label="Total Principal Amount"
                    placeholder="1000000"
                    keyboardType="numeric"
                    value={principal}
                    onChangeText={setPrincipal}
                  />
                  <Input
                    label="Annual Interest Rate (%)"
                    placeholder="8.5"
                    keyboardType="numeric"
                    value={interestRate}
                    onChangeText={setInterestRate}
                  />
                  <Input
                    label="Tenure (Months)"
                    placeholder="120"
                    keyboardType="numeric"
                    value={tenure}
                    onChangeText={setTenure}
                  />
                  <Input
                    label="Monthly EMI Amount"
                    placeholder="12000"
                    keyboardType="numeric"
                    value={emi}
                    onChangeText={setEmi}
                  />
                  <Button onPress={handleAddFormal} loading={isLoading} size="md">
                    Register Loan
                  </Button>
                </View>
              )}

              {/* Formal Loan list */}
              <Text className="text-xs font-black text-text3 uppercase tracking-widest mb-3 ml-1">
                Bank Loans Overview
              </Text>
              {formalLoans.length === 0 ? (
                <View className="bg-surface border border-border rounded-xl p-8 items-center">
                  <Text className="text-text3 text-xs">No active bank loans registered</Text>
                </View>
              ) : (
                formalLoans.map((loan) => (
                  <View
                    key={loan.id}
                    className="bg-surface border border-border rounded-2xl p-4 mb-3"
                  >
                    <View className="flex-row justify-between items-center mb-3">
                      <View className="flex-row items-center gap-2">
                        <Landmark size={18} color="#7C5CFC" />
                        <Text className="text-sm font-black text-text">
                          {loan.bankName}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          Alert.alert('Remove Loan', 'Delete this bank loan database details?', [
                            { text: 'Cancel' },
                            { text: 'Delete', style: 'destructive', onPress: () => deleteFormalLoan(loan.id) },
                          ]);
                        }}
                        className="p-1 bg-bg3 rounded border border-border"
                      >
                        <Trash2 size={12} color="#EF4444" />
                      </TouchableOpacity>
                    </View>

                    {/* EMI / outstanding details */}
                    <View className="flex-row justify-between items-center mb-2.5">
                      <Text className="text-[10px] text-text3 font-bold uppercase tracking-wider">
                        EMI: {formatAmount(loan.emiAmount)} / mo
                      </Text>
                      <Text className="text-[10px] text-text3 font-bold uppercase tracking-wider">
                        Rate: {loan.interestRate}%
                      </Text>
                    </View>

                    <View className="bg-bg3 p-3 rounded-xl border border-border mb-4">
                      <Text className="text-[9px] uppercase tracking-widest text-text3 mb-0.5">
                        Remaining Principal Balance
                      </Text>
                      <Text className="text-xl font-black text-text">
                        {formatAmount(loan.remainingPrincipal || loan.loanAmount)}
                      </Text>
                    </View>

                    {/* Actions Grid */}
                    <View className="flex-row gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onPress={() => {
                          setActiveFormalLoan(loan);
                          setTransactionAmount(String(loan.emiAmount));
                          setPayEmiModalVisible(true);
                        }}
                      >
                        Pay EMI
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onPress={() => {
                          setActiveFormalLoan(loan);
                          setTransactionAmount('');
                          setPrepayModalVisible(true);
                        }}
                      >
                        Prepay
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onPress={() => {
                          setActiveFormalLoan(loan);
                          setSimulationAmount('');
                          setSimulationResult(null);
                          setSimulationModalVisible(true);
                        }}
                      >
                        Simulate
                      </Button>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>

        {/* MODAL 1: PAY EMI */}
        <Modal
          visible={payEmiModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setPayEmiModalVisible(false)}
        >
          <View className="flex-1 bg-black/60 items-center justify-center p-6">
            <View className="bg-surface border border-border w-full rounded-2xl p-5">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                Record EMI Payment
              </Text>
              <Input
                label="Amount"
                keyboardType="numeric"
                value={transactionAmount}
                onChangeText={setTransactionAmount}
              />
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Withdraw Account
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
                <View className="flex-row gap-2">
                  {accounts.map((acc) => (
                    <Button
                      key={acc.id}
                      variant={String(acc.id) === selectedAccountId ? 'primary' : 'outline'}
                      size="sm"
                      onPress={() => setSelectedAccountId(String(acc.id))}
                    >
                      {acc.name}
                    </Button>
                  ))}
                </View>
              </ScrollView>
              <View className="flex-row gap-3">
                <Button variant="outline" className="flex-1" onPress={() => setPayEmiModalVisible(false)}>
                  Cancel
                </Button>
                <Button className="flex-1" onPress={handlePayEmi} loading={isLoading}>
                  Confirm Pay
                </Button>
              </View>
            </View>
          </View>
        </Modal>

        {/* MODAL 2: PREPAY */}
        <Modal
          visible={prepayModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setPrepayModalVisible(false)}
        >
          <View className="flex-1 bg-black/60 items-center justify-center p-6">
            <View className="bg-surface border border-border w-full rounded-2xl p-5">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                Log Prepayment
              </Text>
              <Input
                label="Prepayment Amount"
                keyboardType="numeric"
                value={transactionAmount}
                onChangeText={setTransactionAmount}
              />
              <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
                Withdraw Account
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
                <View className="flex-row gap-2">
                  {accounts.map((acc) => (
                    <Button
                      key={acc.id}
                      variant={String(acc.id) === selectedAccountId ? 'primary' : 'outline'}
                      size="sm"
                      onPress={() => setSelectedAccountId(String(acc.id))}
                    >
                      {acc.name}
                    </Button>
                  ))}
                </View>
              </ScrollView>
              <View className="flex-row gap-3">
                <Button variant="outline" className="flex-1" onPress={() => setPrepayModalVisible(false)}>
                  Cancel
                </Button>
                <Button className="flex-1" onPress={handlePrepay} loading={isLoading}>
                  Confirm Prepay
                </Button>
              </View>
            </View>
          </View>
        </Modal>

        {/* MODAL 3: SIMULATE PREPAYMENT */}
        <Modal
          visible={simulationModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setSimulationModalVisible(false)}
        >
          <View className="flex-1 bg-black/60 items-center justify-center p-6">
            <View className="bg-surface border border-border w-full rounded-2xl p-5 max-h-[85%]">
              <Text className="text-xs font-black text-text uppercase tracking-wider mb-4">
                Prepayment Simulator
              </Text>

              <Input
                label="Simulated Lump Sum Amount"
                placeholder="50000"
                keyboardType="numeric"
                value={simulationAmount}
                onChangeText={setSimulationAmount}
              />

              <Button
                variant="outline"
                className="mb-4"
                onPress={handleSimulate}
                icon={<Sparkles size={14} color="#7C5CFC" />}
              >
                Run Simulation
              </Button>

              {/* Simulation Result */}
              {simulationResult && (
                <ScrollView className="bg-bg3 border border-border rounded-xl p-3.5 mb-4 max-h-[50%]">
                  <Text className="text-[10px] font-black text-accent uppercase tracking-widest mb-3">
                    Projection Output
                  </Text>
                  <View className="mb-2">
                    <Text className="text-[8px] uppercase tracking-widest text-text3">
                      Interest Savings
                    </Text>
                    <Text className="text-sm font-black text-green">
                      {formatAmount(simulationResult.interestSavings || 0)}
                    </Text>
                  </View>
                  <View className="mb-2">
                    <Text className="text-[8px] uppercase tracking-widest text-text3">
                      New Tenure Remaining
                    </Text>
                    <Text className="text-sm font-bold text-text">
                      {simulationResult.newTenureMonths} Months
                    </Text>
                  </View>
                  <View>
                    <Text className="text-[8px] uppercase tracking-widest text-text3">
                      Tenure Saved
                    </Text>
                    <Text className="text-sm font-bold text-text">
                      {simulationResult.tenureSavedMonths} Months
                    </Text>
                  </View>
                </ScrollView>
              )}

              <Button onPress={() => setSimulationModalVisible(false)} size="md">
                Dismiss
              </Button>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
