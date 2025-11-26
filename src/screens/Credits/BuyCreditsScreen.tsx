// src/screens/Credits/BuyCreditsScreen.tsx

import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useStripe } from "@stripe/stripe-react-native";

import { useAuth } from "../../context/AuthContext";
import { createPaymentIntent } from "../../Apis/stripeClient";
import { addCredits, getUserBalance } from "../../Apis/supabase";

const BuyCreditsScreen = () => {
  const { user } = useAuth();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const [amount, setAmount] = useState<number>(100); // monto por defecto (100 monedas)
  const [loading, setLoading] = useState(false);

  const presetAmounts = [50, 100, 200, 500];

  const handleBuy = async () => {
    if (!user) {
      Alert.alert("Error", "Debes iniciar sesión para comprar monedas.");
      return;
    }

    if (!amount || amount <= 0) {
      Alert.alert("Monto inválido", "Ingresa un monto mayor a 0.");
      return;
    }

    try {
      setLoading(true);

      // 1) Crear PaymentIntent en el Edge Function
      const clientSecret = await createPaymentIntent(amount);

      // 2) Inicializar Payment Sheet
      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: clientSecret,
        merchantDisplayName: "Casinoganas",
        defaultBillingDetails: {
          name: user.email || "Jugador",
        },
        allowsDelayedPaymentMethods: false,
      });

      if (initError) {
        console.log("Stripe init error", initError);
        Alert.alert("Error", "No se pudo iniciar el pago.");
        return;
      }

      // 3) Mostrar Payment Sheet
      const { error: presentError } = await presentPaymentSheet();

      if (presentError) {
        console.log("Stripe error", presentError);
        if (presentError.code === "Canceled") {
          Alert.alert("Pago cancelado", "No se realizó el cargo.");
        } else {
          Alert.alert("Error", presentError.message || "Error al procesar el pago.");
        }
        return;
      }

      // 4) Pago OK → acreditamos monedas en Supabase
      await addCredits(user.id, amount);

      // (Opcional) ver saldo actualizado en consola
      const balanceData = await getUserBalance(user.id);
      console.log("Nuevo balance:", balanceData.balance);

      Alert.alert(
        "Pago exitoso",
        `Se acreditaron ${amount} monedas a tu cuenta. 🎉`
      );
    } catch (e: any) {
      console.log("Error general compra:", e);
      Alert.alert(
        "Error",
        "Hubo un problema al procesar el pago. Intenta de nuevo."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={["#050509", "#111120"]} style={styles.container}>
      <Text style={styles.title}>Comprar monedas</Text>
      <Text style={styles.subtitle}>
        Las monedas se usan para jugar y luego puedes retirarlas
        (1 moneda = 1 peso).
      </Text>

      <View style={styles.amountSelector}>
        {presetAmounts.map((value) => (
          <TouchableOpacity
            key={value}
            style={[
              styles.amountButton,
              amount === value && styles.amountButtonActive,
            ]}
            onPress={() => setAmount(value)}
            disabled={loading}
          >
            <Text
              style={[
                styles.amountText,
                amount === value && styles.amountTextActive,
              ]}
            >
              {value} monedas
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.buyButton, loading && { opacity: 0.7 }]}
        onPress={handleBuy}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Ionicons name="card-outline" size={22} color="#fff" />
            <Text style={styles.buyButtonText}>
              Pagar ${amount} MXN
            </Text>
          </>
        )}
      </TouchableOpacity>

      <Text style={styles.notice}>
        Usamos Stripe para procesar tus pagos de forma segura.
      </Text>
    </LinearGradient>
  );
};

export default BuyCreditsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 80,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: "#B0B0C0",
    marginBottom: 24,
  },
  amountSelector: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 40,
  },
  amountButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#444",
  },
  amountButtonActive: {
    backgroundColor: "#FFC107",
    borderColor: "#FFC107",
  },
  amountText: {
    color: "#FFFFFF",
    fontWeight: "500",
  },
  amountTextActive: {
    color: "#000",
    fontWeight: "700",
  },
  buyButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#4CAF50",
    paddingVertical: 14,
    borderRadius: 28,
  },
  buyButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  notice: {
    marginTop: 24,
    fontSize: 12,
    color: "#8888A0",
    textAlign: "center",
  },
});
