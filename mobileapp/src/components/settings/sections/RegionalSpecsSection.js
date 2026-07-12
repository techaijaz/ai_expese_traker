import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Globe, Coins, CalendarDays, Hash, MapPin, Clock, Loader2 } from 'lucide-react-native';
import SettingsCard, { SettingsInnerBox } from '../SettingsCard';
import SettingsSelectModal, { SettingsSelectTrigger } from '../SettingsSelectModal';
import { useAuthContext } from '../../../context/AuthContext';
import { useTheme } from '../../../context/ThemeContext';
import SettingsService from '../../../services/SettingsService';
import {
  CURRENCY_OPTIONS,
  DATE_FORMAT_OPTIONS,
  FISCAL_YEAR_OPTIONS,
  COUNTRY_OPTIONS,
  TIMEZONE_BY_COUNTRY,
  getLabelForValue,
} from '../../../utils/settingsConstants';

function SectionHeader({ icon: Icon, title, description, colors }) {
  return (
    <View className="flex-row items-center gap-3 mb-3">
      <View className="p-2 rounded-lg" style={{ backgroundColor: 'rgba(99,102,241,0.1)' }}>
        <Icon size={14} color="#6366F1" />
      </View>
      <View className="flex-1">
        <Text className="text-[13px] font-bold" style={{ color: colors.text }}>{title}</Text>
        <Text className="text-[10px] font-medium" style={{ color: colors.text3 }}>{description}</Text>
      </View>
    </View>
  );
}

export default function RegionalSpecsSection() {
  const { user, refreshUser } = useAuthContext();
  const { colors } = useTheme();
  const prefs = user?.settings || user?.preferences || {};

  const [currency, setCurrency] = useState('INR');
  const [decimalPlaces, setDecimalPlaces] = useState(2);
  const [fiscalYear, setFiscalYear] = useState('APR-MAR');
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');
  const [timezone, setTimezone] = useState('UTC');
  const [country, setCountry] = useState('IN');
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);

  useEffect(() => {
    setCurrency(prefs.currency || 'INR');
    setDecimalPlaces(prefs.decimalPlaces ?? 2);
    setFiscalYear(prefs.fiscalYear || 'APR-MAR');
    setDateFormat(prefs.dateFormat || 'DD/MM/YYYY');
    if (user?.country) setCountry(user.country);
    if (user?.timezone) setTimezone(user.timezone);
  }, [user, prefs]);

  const save = async (updates = {}) => {
    setSaving(true);
    try {
      const payload = { currency, decimalPlaces, fiscalYear, dateFormat, country, timezone, ...updates };
      await SettingsService.updatePreferences(payload);
      await refreshUser();
    } finally {
      setSaving(false);
    }
  };

  const timezoneOptions = (TIMEZONE_BY_COUNTRY[country] || [timezone]).map((tz) => ({ value: tz, label: tz }));

  const fields = [
    {
      key: 'currency',
      icon: Coins,
      title: 'Base Currency',
      description: 'System-wide default currency',
      options: CURRENCY_OPTIONS,
      value: currency,
      onSelect: (val) => { setCurrency(val); save({ currency: val }); },
    },
    {
      key: 'dateFormat',
      icon: CalendarDays,
      title: 'Date Format',
      description: 'Display style for ledger',
      options: DATE_FORMAT_OPTIONS,
      value: dateFormat,
      onSelect: (val) => { setDateFormat(val); save({ dateFormat: val }); },
    },
    {
      key: 'fiscalYear',
      icon: CalendarDays,
      title: 'Fiscal Year',
      description: 'Reporting anchor period',
      options: FISCAL_YEAR_OPTIONS,
      value: fiscalYear,
      onSelect: (val) => { setFiscalYear(val); save({ fiscalYear: val }); },
    },
    {
      key: 'country',
      icon: MapPin,
      title: 'Country',
      description: 'Default context and code',
      options: COUNTRY_OPTIONS,
      value: country,
      onSelect: (val) => {
        const tz = TIMEZONE_BY_COUNTRY[val]?.[0] || 'UTC';
        setCountry(val);
        setTimezone(tz);
        save({ country: val, timezone: tz });
      },
    },
    {
      key: 'timezone',
      icon: Clock,
      title: 'Timezone',
      description: 'System calculation anchor',
      options: timezoneOptions,
      value: timezone,
      onSelect: (val) => { setTimezone(val); save({ timezone: val }); },
    },
  ];

  const activeField = fields.find((f) => f.key === modal);

  return (
    <SettingsCard
      icon={Globe}
      iconColor="#6366F1"
      iconBg="rgba(99,102,241,0.1)"
      title="Regional Specs"
      description="Configure localization and regional formatting"
    >
      <SettingsInnerBox>
        {fields.map((field) => (
          <View key={field.key} className="mb-6">
            <SectionHeader icon={field.icon} title={field.title} description={field.description} colors={colors} />
            <SettingsSelectTrigger
              value={getLabelForValue(field.options, field.value)}
              onPress={() => setModal(field.key)}
              disabled={saving}
            />
          </View>
        ))}

        <View>
          <SectionHeader icon={Hash} title="Precision" description="Decimal places for amounts" colors={colors} />
          <View className="flex-row gap-2">
            {[0, 1, 2, 3, 4].map((n) => {
              const active = decimalPlaces === n;
              return (
                <TouchableOpacity
                  key={n}
                  disabled={saving}
                  onPress={() => {
                    setDecimalPlaces(n);
                    save({ decimalPlaces: n });
                  }}
                  className="w-9 h-9 rounded-xl border items-center justify-center"
                  style={{
                    borderColor: active ? '#6366F1' : colors.border,
                    backgroundColor: active ? '#6366F1' : colors.bg3,
                  }}
                >
                  <Text className="text-sm font-bold" style={{ color: active ? '#FFF' : colors.text2 }}>
                    {n}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </SettingsInnerBox>

      {saving ? (
        <View className="flex-row items-center justify-center gap-2 pt-3">
          <Loader2 size={12} color="#6366F1" />
          <Text className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#6366F1' }}>
            Updating cloud preferences...
          </Text>
        </View>
      ) : null}

      {activeField ? (
        <SettingsSelectModal
          visible={!!modal}
          onClose={() => setModal(null)}
          title={activeField.title}
          options={activeField.options}
          selectedValue={activeField.value}
          onSelect={activeField.onSelect}
        />
      ) : null}
    </SettingsCard>
  );
}
