import React from 'react';
import { CheckoutScreen } from './CheckoutScreen';

/**
 * Rota legada /premium-checkout unificada ao seletor de serviços individuais
 * (sem pacotes fixos — cada serviço é selecionado individualmente).
 */
export function PremiumCheckoutScreen() {
  return <CheckoutScreen />;
}
