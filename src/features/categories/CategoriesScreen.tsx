import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import { useCategories, useFinanceMutations } from '../../hooks/useFinanceQueries';
import type { CategoryType } from '../../types/domain';
import { categoryFormSchema } from '../../schemas/domain';
import { useThemeColors } from '../../theme/colors';
import { AnimatedSection, ScalePressable } from '../../components/common/AnimatedPrimitives';

const PRESET_COLORS = ['#0A66C2', '#16A34A', '#DC2626', '#F97316', '#8B5CF6', '#EC4899', '#0EA5E9', '#14B8A6'];

export default function CategoriesScreen() {
  const colors = useThemeColors();
  const { data: categories = [] } = useCategories();
  const { createCategory, deleteCategory } = useFinanceMutations();

  const [tab, setTab] = useState<CategoryType>('expense');
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0]);
  const [error, setError] = useState<string | null>(null);

  const filtered = categories.filter((c) => c.type === tab);
  const parents = filtered.filter((c) => !c.parent_id);

  const handleCreate = async () => {
    setError(null);
    const parsed = categoryFormSchema.safeParse({
      name,
      type: tab,
      parent_id: parentId,
      icon: 'tag',
      color: selectedColor,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid category');
      return;
    }

    try {
      await createCategory.mutateAsync(parsed.data);
      setName('');
      setParentId(null);
      setModalVisible(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save category');
    }
  };

  const handleDelete = (id: string, catName: string) => {
    Alert.alert('Delete Category?', `Delete "${catName}"? Existing transactions keep their amounts.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteCategory.mutateAsync(id) },
    ]);
  };

  return (
    <ScreenWrapper
      title="Categories"
      subtitle="Default & custom categories"
      headerRight={
        <TouchableOpacity
          onPress={() => setModalVisible(true)}
          className="flex-row items-center bg-white/20 px-3.5 py-2 rounded-full">
          <Ionicons name="add" size={18} color="white" />
          <Text className="text-white text-xs font-semibold ml-1">New</Text>
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5">
        <View
          className="flex-row p-1 rounded-2xl border mb-5"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          {(['expense', 'income'] as const).map((t) => {
            const active = tab === t;
            return (
              <TouchableOpacity
                key={t}
                onPress={() => setTab(t)}
                className="flex-1 py-2.5 rounded-xl items-center"
                style={{ backgroundColor: active ? colors.primary : 'transparent' }}>
                <Text
                  className="text-sm font-semibold capitalize"
                  style={{ color: active ? '#FFFFFF' : colors.textMuted }}>
                  {t} Categories
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View className="gap-2.5">
          {parents.map((cat, idx) => {
            const subs = filtered.filter((sub) => sub.parent_id === cat.id);
            return (
              <AnimatedSection
                key={cat.id}
                delay={idx * 25}
                className="rounded-2xl p-4 border"
                style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1">
                    <View
                      className="w-10 h-10 rounded-full items-center justify-center mr-3"
                      style={{ backgroundColor: `${cat.color}20` }}>
                      <View className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: cat.color }} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-base font-semibold" style={{ color: colors.text }}>
                        {cat.name}
                      </Text>
                      <Text className="text-xs" style={{ color: colors.textMuted }}>
                        {cat.is_default ? 'Default' : 'Custom'}
                        {subs.length > 0 ? ` · ${subs.length} subcategory(s)` : ''}
                      </Text>
                    </View>
                  </View>
                  {!cat.is_default ? (
                    <TouchableOpacity onPress={() => handleDelete(cat.id, cat.name)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={colors.expense} />
                    </TouchableOpacity>
                  ) : null}
                </View>

                {subs.length > 0 ? (
                  <View className="flex-row flex-wrap gap-2 mt-3 pl-13">
                    {subs.map((sub) => (
                      <TouchableOpacity
                        key={sub.id}
                        onLongPress={() => handleDelete(sub.id, sub.name)}
                        className="px-3 py-1 rounded-full border"
                        style={{ borderColor: colors.border, backgroundColor: colors.background }}>
                        <Text className="text-xs" style={{ color: colors.textMuted }}>
                          {sub.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}
              </AnimatedSection>
            );
          })}
        </View>
      </View>

      <Modal visible={modalVisible} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/50">
          <View
            className="rounded-t-3xl p-6"
            style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-4" style={{ color: colors.text }}>
              New {tab === 'expense' ? 'Expense' : 'Income'} Category
            </Text>

            {error ? <Text className="text-red-600 text-xs mb-3">{error}</Text> : null}

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Category or subcategory name"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 text-base mb-4"
              style={{ borderColor: colors.border, color: colors.text }}
            />

            <Text className="text-xs font-semibold uppercase mb-2" style={{ color: colors.textMuted }}>
              Parent Category (Optional — makes it a subcategory)
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
              <View className="flex-row gap-2">
                <TouchableOpacity
                  onPress={() => setParentId(null)}
                  className="px-3 py-1.5 rounded-full border"
                  style={{
                    backgroundColor: parentId === null ? colors.primary : 'transparent',
                    borderColor: parentId === null ? colors.primary : colors.border,
                  }}>
                  <Text
                    className="text-xs font-semibold"
                    style={{ color: parentId === null ? '#FFFFFF' : colors.textMuted }}>
                    Top-level
                  </Text>
                </TouchableOpacity>
                {parents.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => setParentId(p.id)}
                    className="px-3 py-1.5 rounded-full border"
                    style={{
                      backgroundColor: parentId === p.id ? colors.primary : 'transparent',
                      borderColor: parentId === p.id ? colors.primary : colors.border,
                    }}>
                    <Text
                      className="text-xs font-semibold"
                      style={{ color: parentId === p.id ? '#FFFFFF' : colors.textMuted }}>
                      {p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text className="text-xs font-semibold uppercase mb-2" style={{ color: colors.textMuted }}>
              Color
            </Text>
            <View className="flex-row gap-3 mb-6">
              {PRESET_COLORS.map((hex) => (
                <TouchableOpacity
                  key={hex}
                  onPress={() => setSelectedColor(hex)}
                  className="w-8 h-8 rounded-full items-center justify-center"
                  style={{
                    backgroundColor: hex,
                    borderWidth: selectedColor === hex ? 3 : 0,
                    borderColor: colors.text,
                  }}
                />
              ))}
            </View>

            <View className="flex-row gap-3">
              <ScalePressable
                onPress={() => setModalVisible(false)}
                className="flex-1 py-3.5 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text className="font-semibold" style={{ color: colors.textMuted }}>
                  Cancel
                </Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => void handleCreate()}
                className="flex-1 py-3.5 rounded-xl items-center"
                style={{ backgroundColor: colors.primary }}>
                <Text className="text-white font-semibold">Save</Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}
