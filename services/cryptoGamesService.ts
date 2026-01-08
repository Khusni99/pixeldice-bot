import { BetResult, CoinSettings, UserStats } from '../types';

const BASE_URL = 'https://api.crypto.games/v1';

// Helper to generate a random client seed
export const generateClientSeed = (): string => {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
};

export class CryptoGamesService {
  private apiKey: string;
  private coin: string;

  constructor(apiKey: string, coin: string) {
    this.apiKey = apiKey;
    this.coin = coin;
  }

  // Helper to handle fetch errors
  private async handleResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      const errorText = await response.text();
      let errorMessage = `API Error ${response.status}`;
      try {
        const json = JSON.parse(errorText);
        if (json.Message) errorMessage = json.Message;
      } catch (e) {
        // Use default error text
      }
      throw new Error(errorMessage);
    }
    return response.json();
  }

  async getSettings(): Promise<CoinSettings> {
    const response = await fetch(`${BASE_URL}/settings/${this.coin}`);
    return this.handleResponse<CoinSettings>(response);
  }

  async getUserStats(): Promise<UserStats> {
    const response = await fetch(`${BASE_URL}/user/${this.coin}/${this.apiKey}`);
    return this.handleResponse<UserStats>(response);
  }

  async getNextSeed(): Promise<{ NextServerSeedHash: string }> {
    const response = await fetch(`${BASE_URL}/nextseed/${this.coin}/${this.apiKey}`);
    return this.handleResponse<{ NextServerSeedHash: string }>(response);
  }

  async placeBet(
    betAmount: number,
    payout: number,
    isOver: boolean,
    clientSeed: string = generateClientSeed()
  ): Promise<BetResult> {
    const payload = {
      Bet: betAmount,
      Payout: payout,
      UnderOver: isOver, // API expects boolean. Usually true for > target
      ClientSeed: clientSeed
    };

    const response = await fetch(`${BASE_URL}/placebet/${this.coin}/${this.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    return this.handleResponse<BetResult>(response);
  }
}