import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Alert } from 'react-native';
import { Download, FileSpreadsheet, FileJson, Loader2, ShieldCheck } from 'lucide-react-native';
import SettingsCard, { SettingsInnerBox } from '../SettingsCard';
import { useTheme } from '../../../context/ThemeContext';
import SettingsService from '../../../services/SettingsService';

export default function DataExportSection() {
  const { colors } = useTheme();
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingJson, setExportingJson] = useState(false);

  const handleExport = async (format) => {
    format === 'csv' ? setExportingCsv(true) : setExportingJson(true);
    try {
      const res = await SettingsService.exportData(format);
      Alert.alert('Export Started', res.message || 'Export process started. The data will be sent to your email.');
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Export failed. Please try again later.');
    } finally {
      format === 'csv' ? setExportingCsv(false) : setExportingJson(false);
    }
  };

  const ExportButton = ({ format, icon: Icon, iconColor, title, subtitle, loading }) => (
    <TouchableOpacity
      onPress={() => handleExport(format)}
      disabled={loading}
      className="flex-1 p-4 rounded-xl border"
      style={{
        borderColor: colors.border,
        backgroundColor: `${colors.bg3}50`,
        opacity: loading ? 0.7 : 1,
      }}
    >
      <View className="flex-row items-center gap-3">
        <View className="p-2 rounded-lg" style={{ backgroundColor: `${iconColor}18` }}>
          <Icon size={18} color={iconColor} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-bold" style={{ color: colors.text }}>
            {loading ? 'Exporting...' : title}
          </Text>
          <Text className="text-[10px] font-medium mt-0.5" style={{ color: colors.text3 }}>{subtitle}</Text>
        </View>
        {loading ? <Loader2 size={16} color={colors.text3} /> : null}
      </View>
    </TouchableOpacity>
  );

  return (
    <SettingsCard
      icon={Download}
      iconColor="#6366F1"
      iconBg="rgba(99,102,241,0.1)"
      title="Data Export"
      description="Securely download your financial data"
    >
      <SettingsInnerBox>
        <View className="flex-row items-start gap-3 mb-5">
          <View className="p-2 rounded-full" style={{ backgroundColor: 'rgba(16,185,129,0.1)' }}>
            <ShieldCheck size={18} color="#10B981" />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-bold" style={{ color: colors.text }}>Secure Vault Export</Text>
            <Text className="text-[11px] mt-0.5 leading-relaxed" style={{ color: colors.text3 }}>
              Download a complete snapshot of your financial ledger. All exports are encrypted using your session token.
            </Text>
          </View>
        </View>
        <View className="flex-row gap-3">
          <ExportButton
            format="csv"
            icon={FileSpreadsheet}
            iconColor="#10B981"
            title="Export CSV"
            subtitle="Spreadsheet format"
            loading={exportingCsv}
          />
          <ExportButton
            format="json"
            icon={FileJson}
            iconColor="#F97316"
            title="Export JSON"
            subtitle="Complete data dump"
            loading={exportingJson}
          />
        </View>
      </SettingsInnerBox>
    </SettingsCard>
  );
}
