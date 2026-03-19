import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

type Goal = 'muscle' | 'fatloss' | 'maintain';

type Product = {
  name: string;
  brands?: string;
  imageUrl?: string;
  nutriments: {
    calories?: number;
    protein?: number;
    carbs?: number;
    fat?: number;
    sugar?: number;
    fiber?: number;
    sodium?: number;
  };
  ingredientsText?: string;
};

type Analysis = {
  verdict: string;
  positives: string[];
  warnings: string[];
  suggestion: string;
};

const SAMPLE_BARCODES = [
  '737628064502', // Clif Bar example
  '3017620422003', // Nutella example
  '5449000000996', // Coca-Cola example
];

export default function App(): React.JSX.Element {
  const [goal, setGoal] = useState<Goal>('muscle');
  const [barcode, setBarcode] = useState('3017620422003');
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string>('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const title = useMemo(() => {
    if (goal === 'muscle') return 'Build Muscle';
    if (goal === 'fatloss') return 'Lose Fat';
    return 'Maintain';
  }, [goal]);

  useEffect(() => {
    void lookupBarcode(barcode);
  }, []);

  async function lookupBarcode(code: string): Promise<void> {
    const cleaned = code.trim();

    if (!cleaned) {
      setError('Enter a barcode first.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setProduct(null);
      setAnalysis(null);

      const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${cleaned}.json`);

      if (!response.ok) {
        throw new Error(`API request failed with status ${response.status}`);
      }

      const data = await response.json();

      if (!data?.product) {
        throw new Error('Product not found. Try another barcode.');
      }

      const mapped: Product = {
        name: data.product.product_name || 'Unknown product',
        brands: data.product.brands,
        imageUrl: data.product.image_url,
        nutriments: {
          calories: data.product.nutriments?.['energy-kcal_100g'],
          protein: data.product.nutriments?.proteins_100g,
          carbs: data.product.nutriments?.carbohydrates_100g,
          fat: data.product.nutriments?.fat_100g,
          sugar: data.product.nutriments?.sugars_100g,
          fiber: data.product.nutriments?.fiber_100g,
          sodium: data.product.nutriments?.sodium_100g,
        },
        ingredientsText: data.product.ingredients_text,
      };

      setProduct(mapped);
      setAnalysis(analyzeProduct(mapped, goal));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  function handleAnalyzePress(): void {
    void lookupBarcode(barcode);
  }

  async function handleOpenScanner(): Promise<void> {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        setError('Camera permission is required for barcode scanning.');
        return;
      }
    }

    setError('');
    setIsScannerOpen(true);
  }

  function handleBarcodeScanned(event: { data?: string | null }): void {
    const scannedValue = event.data?.trim();

    if (!scannedValue) {
      return;
    }

    setIsScannerOpen(false);
    setBarcode(scannedValue);
    void lookupBarcode(scannedValue);
  }

  function handleGoalChange(nextGoal: Goal): void {
    setGoal(nextGoal);
    if (product) {
      setAnalysis(analyzeProduct(product, nextGoal));
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <FlatList
        contentContainerStyle={styles.content}
        data={[]}
        renderItem={null}
        ListHeaderComponent={
          <>
            <Text style={styles.kicker}>Nutrition App MVP</Text>
            <Text style={styles.heading}>Scan food, then judge it by your goal.</Text>
            <Text style={styles.subheading}>
              Starting simple: enter a barcode, fetch nutrition data, and show clear feedback.
            </Text>

            <View style={styles.card}>
              <Text style={styles.label}>Current goal</Text>
              <Text style={styles.goalTitle}>{title}</Text>
              <View style={styles.goalRow}>
                <GoalButton label="Muscle" active={goal === 'muscle'} onPress={() => handleGoalChange('muscle')} />
                <GoalButton label="Fat Loss" active={goal === 'fatloss'} onPress={() => handleGoalChange('fatloss')} />
                <GoalButton label="Maintain" active={goal === 'maintain'} onPress={() => handleGoalChange('maintain')} />
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.label}>Barcode</Text>
              <TextInput
                style={styles.input}
                value={barcode}
                onChangeText={setBarcode}
                keyboardType="number-pad"
                placeholder="Enter barcode"
                placeholderTextColor="#7a7f8d"
              />
              <View style={styles.sampleRow}>
                {SAMPLE_BARCODES.map((code) => (
                  <TouchableOpacity key={code} style={styles.sampleChip} onPress={() => setBarcode(code)}>
                    <Text style={styles.sampleChipText}>{code}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.actionRow}>
                <TouchableOpacity style={[styles.primaryButton, styles.actionButton]} onPress={handleAnalyzePress} disabled={loading}>
                  <Text style={styles.primaryButtonText}>{loading ? 'Checking...' : 'Analyze Food'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.secondaryButton, styles.actionButton]} onPress={() => void handleOpenScanner()}>
                  <Text style={styles.secondaryButtonText}>Scan Barcode</Text>
                </TouchableOpacity>
              </View>

              {isScannerOpen ? (
                <View style={styles.scannerWrap}>
                  <CameraView
                    style={styles.camera}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
                    onBarcodeScanned={handleBarcodeScanned}
                  />
                  <View style={styles.scannerOverlay} pointerEvents="none">
                    <View style={styles.scannerBox} />
                  </View>
                  <TouchableOpacity style={styles.cancelScanButton} onPress={() => setIsScannerOpen(false)}>
                    <Text style={styles.cancelScanText}>Close Scanner</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {product ? (
              <View style={styles.card}>
                <Text style={styles.productName}>{product.name}</Text>
                {!!product.brands && <Text style={styles.productBrand}>{product.brands}</Text>}

                <View style={styles.statsGrid}>
                  <Stat label="Calories" value={product.nutriments.calories} unit="kcal" />
                  <Stat label="Protein" value={product.nutriments.protein} unit="g" />
                  <Stat label="Carbs" value={product.nutriments.carbs} unit="g" />
                  <Stat label="Fat" value={product.nutriments.fat} unit="g" />
                  <Stat label="Sugar" value={product.nutriments.sugar} unit="g" />
                  <Stat label="Fiber" value={product.nutriments.fiber} unit="g" />
                </View>
              </View>
            ) : null}

            {analysis ? (
              <View style={styles.card}>
                <Text style={styles.analysisTitle}>Verdict</Text>
                <Text style={styles.verdict}>{analysis.verdict}</Text>

                <Text style={styles.sectionTitle}>Good signs</Text>
                {analysis.positives.map((item) => (
                  <Text key={item} style={styles.bulletText}>• {item}</Text>
                ))}

                <Text style={styles.sectionTitle}>Warnings</Text>
                {analysis.warnings.map((item) => (
                  <Text key={item} style={styles.bulletText}>• {item}</Text>
                ))}

                <Text style={styles.sectionTitle}>Suggestion</Text>
                <Text style={styles.suggestion}>{analysis.suggestion}</Text>
              </View>
            ) : null}
          </>
        }
      />
    </SafeAreaView>
  );
}

function GoalButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <TouchableOpacity
      style={[styles.goalButton, active && styles.goalButtonActive]}
      onPress={onPress}
    >
      <Text style={[styles.goalButtonText, active && styles.goalButtonTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value?: number;
  unit: string;
}): React.JSX.Element {
  const safeValue = typeof value === 'number' ? value.toFixed(1) : '—';

  return (
    <View style={styles.statBox}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>
        {safeValue} {safeValue === '—' ? '' : unit}
      </Text>
    </View>
  );
}

function analyzeProduct(product: Product, goal: Goal): Analysis {
  const protein = product.nutriments.protein ?? 0;
  const sugar = product.nutriments.sugar ?? 0;
  const fat = product.nutriments.fat ?? 0;
  const fiber = product.nutriments.fiber ?? 0;
  const calories = product.nutriments.calories ?? 0;

  const positives: string[] = [];
  const warnings: string[] = [];
  let verdict = 'Neutral choice.';
  let suggestion = 'Use this occasionally and compare it with a less processed option.';

  if (protein >= 10) positives.push('Solid protein content per 100g.');
  if (fiber >= 3) positives.push('Decent fiber can help fullness.');
  if (sugar <= 5) positives.push('Sugar is fairly low.');

  if (sugar > 12) warnings.push('High sugar for a regular food choice.');
  if (fat > 17) warnings.push('High fat, so portions matter.');
  if (calories > 300) warnings.push('Calorie dense, which can add up quickly.');
  if (protein < 6) warnings.push('Protein is low for satiety or muscle support.');

  if (goal === 'muscle') {
    if (protein >= 15 && sugar <= 12) {
      verdict = 'Pretty good for muscle gain.';
      suggestion = 'Pair it with a carb or fruit if you want a better post-workout meal.';
    } else if (protein < 10) {
      verdict = 'Not ideal for muscle gain.';
      suggestion = 'A higher-protein option like Greek yogurt, eggs, tuna, or chicken would fit better.';
    }
  }

  if (goal === 'fatloss') {
    if (protein >= 10 && calories <= 220 && sugar <= 8) {
      verdict = 'Good fit for fat loss.';
      suggestion = 'This looks decent for staying fuller without blowing calories.';
    } else {
      verdict = 'Be careful if fat loss is the goal.';
      suggestion = 'Try a food with higher protein and lower sugar to make dieting easier.';
    }
  }

  if (goal === 'maintain') {
    if (protein >= 8 && sugar <= 10) {
      verdict = 'Reasonable everyday option.';
      suggestion = 'This can fit a balanced diet if the rest of your day is solid.';
    }
  }

  if (positives.length === 0) positives.push('Convenient packaged food option.');
  if (warnings.length === 0) warnings.push('No major red flags from the basic nutrition check.');

  return { verdict, positives, warnings, suggestion };
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f1115',
  },
  content: {
    padding: 20,
    paddingBottom: 36,
    gap: 16,
  },
  kicker: {
    color: '#7dd3fc',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  heading: {
    color: '#f8fafc',
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 36,
  },
  subheading: {
    color: '#aab1bf',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 18,
  },
  card: {
    backgroundColor: '#171a21',
    borderWidth: 1,
    borderColor: '#252a35',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  label: {
    color: '#97a0b3',
    fontSize: 13,
    marginBottom: 6,
  },
  goalTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
  },
  goalRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  goalButton: {
    borderWidth: 1,
    borderColor: '#303746',
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#12151b',
  },
  goalButtonActive: {
    backgroundColor: '#7dd3fc',
    borderColor: '#7dd3fc',
  },
  goalButtonText: {
    color: '#d4d8e2',
    fontWeight: '600',
  },
  goalButtonTextActive: {
    color: '#06131c',
  },
  input: {
    backgroundColor: '#101319',
    color: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2b3240',
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
    marginBottom: 10,
  },
  sampleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  sampleChip: {
    backgroundColor: '#101319',
    borderWidth: 1,
    borderColor: '#2b3240',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  sampleChipText: {
    color: '#cbd5e1',
    fontSize: 12,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
  },
  primaryButton: {
    backgroundColor: '#7dd3fc',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  secondaryButton: {
    backgroundColor: '#101319',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2b3240',
  },
  secondaryButtonText: {
    color: '#e5e7eb',
    fontSize: 16,
    fontWeight: '700',
  },
  scannerWrap: {
    marginTop: 14,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2b3240',
    backgroundColor: '#000000',
  },
  camera: {
    height: 320,
    width: '100%',
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerBox: {
    width: '78%',
    height: 120,
    borderWidth: 2,
    borderColor: '#7dd3fc',
    borderRadius: 18,
    backgroundColor: 'transparent',
  },
  cancelScanButton: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    backgroundColor: 'rgba(15,17,21,0.92)',
    borderWidth: 1,
    borderColor: '#2b3240',
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  cancelScanText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  primaryButtonText: {
    color: '#06131c',
    fontSize: 16,
    fontWeight: '800',
  },
  errorBox: {
    backgroundColor: '#2a1316',
    borderColor: '#5d232a',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  errorText: {
    color: '#fda4af',
    fontSize: 14,
  },
  productName: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 4,
  },
  productBrand: {
    color: '#9ca3af',
    fontSize: 14,
    marginBottom: 14,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statBox: {
    width: '47%',
    backgroundColor: '#101319',
    borderWidth: 1,
    borderColor: '#2b3240',
    borderRadius: 14,
    padding: 12,
  },
  statLabel: {
    color: '#9aa4b2',
    fontSize: 12,
    marginBottom: 6,
  },
  statValue: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  analysisTitle: {
    color: '#97a0b3',
    fontSize: 13,
    marginBottom: 6,
  },
  verdict: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 14,
  },
  sectionTitle: {
    color: '#7dd3fc',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 6,
  },
  bulletText: {
    color: '#d7dde8',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 4,
  },
  suggestion: {
    color: '#e5e7eb',
    fontSize: 15,
    lineHeight: 22,
  },
});
