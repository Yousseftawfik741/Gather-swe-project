import "dotenv/config";

export interface PaymobBillingData {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
}

export interface CreatePaymobIntentionInput {
  amount: number;
  currency: string;
  specialReference: string;
  description: string;
  billingData: PaymobBillingData;
}

interface PaymobIntentionResponse {
  id: string;
  client_secret: string;
  intention_order_id: number;
}

export interface PaymobCheckoutResult {
  intentionId: string;
  orderId: number;
  checkoutUrl: string;
}

export class PaymobServiceError extends Error {
  constructor(message: string, public statusCode: number, public outcomeUncertain = false) {
    super(message);
    this.name = "PaymobServiceError";
  }
}

function getPaymobConfiguration() {
  const secretKey = process.env.PAYMOB_SECRET_KEY;
  const publicKey = process.env.PAYMOB_PUBLIC_KEY;
  const integrationId = process.env.PAYMOB_INTEGRATION_ID;
  const baseUrl =
    process.env.PAYMOB_BASE_URL || "https://accept.paymob.com";

  if (!secretKey || !publicKey || !integrationId) {
    throw new PaymobServiceError(
      "Paymob configuration is incomplete",
      503
    );
  }

  const parsedIntegrationId = Number(integrationId);

  if (
    !Number.isSafeInteger(parsedIntegrationId) ||
    parsedIntegrationId <= 0
  ) {
    throw new PaymobServiceError(
      "Invalid Paymob integration ID",
      500
    );
  }

  let parsedBaseUrl: URL;

  try {
    parsedBaseUrl = new URL(baseUrl);
  } catch {
    throw new PaymobServiceError(
      "Invalid Paymob base URL",
      500
    );
  }

  if (parsedBaseUrl.protocol !== "https:") {
    throw new PaymobServiceError(
      "Paymob base URL must use HTTPS",
      500
    );
  }

  return {
    secretKey,
    publicKey,
    integrationId: parsedIntegrationId,
    baseUrl: parsedBaseUrl.origin
  };
}

export async function createPaymobIntention(
  input: CreatePaymobIntentionInput
): Promise<PaymobCheckoutResult> {
  const config = getPaymobConfiguration();

  if (
    !Number.isSafeInteger(input.amount) ||
    input.amount <= 0
  ) {
    throw new PaymobServiceError(
      "Payment amount must be a positive integer in minor currency units",
      400
    );
  }

  if (
    !/^[A-Z]{3}$/.test(input.currency)
  ) {
    throw new PaymobServiceError(
      "Invalid payment currency",
      400
    );
  }

  const notificationUrl = process.env.PAYMOB_NOTIFICATION_URL;
  const redirectionUrl = process.env.PAYMOB_REDIRECTION_URL;

  const payload = {
    amount: input.amount,
    currency: input.currency,
    payment_methods: [config.integrationId],

    items: [
      {
        name: "Gather booking payment",
        amount: input.amount,
        description: input.description,
        quantity: 1
      }
    ],

    billing_data: {
      first_name: input.billingData.firstName,
      last_name: input.billingData.lastName,
      email: input.billingData.email,
      phone_number: input.billingData.phoneNumber
    },

    special_reference: input.specialReference,

    ...(notificationUrl
      ? { notification_url: notificationUrl }
      : {}),

    ...(redirectionUrl
      ? { redirection_url: redirectionUrl }
      : {})
  };

  let response: Response;

  try {
    response = await fetch(
      `${config.baseUrl}/v1/intention/`,
      {
        method: "POST",
        headers: {
          Authorization: `Token ${config.secretKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        redirect: "error",
        signal: AbortSignal.timeout(15000)
      }
    );
  } catch {
    throw new PaymobServiceError(
      "Could not confirm the Paymob payment intention",
      502,
      true
    );
  }

  if (!response.ok) {
    throw new PaymobServiceError(
      "Paymob could not create the payment intention",
      502,
      ![400, 401, 403, 404, 422].includes(response.status)
    );
  }

  let result: PaymobIntentionResponse;

  try {
    result = await response.json() as PaymobIntentionResponse;
  } catch {
    throw new PaymobServiceError(
      "Invalid response received from Paymob",
      502,
      true
    );
  }

  if (
    !result ||
    typeof result.id !== "string" ||
    !result.id.trim() ||
    typeof result.client_secret !== "string" ||
    !result.client_secret.trim() ||
    !Number.isSafeInteger(result.intention_order_id) ||
    result.intention_order_id <= 0
  ) {
    throw new PaymobServiceError(
      "Paymob returned an incomplete payment intention",
      502,
      true
    );
  }

  const checkoutUrl = new URL(
    "/unifiedcheckout/",
    config.baseUrl
  );

  checkoutUrl.searchParams.set(
    "publicKey",
    config.publicKey
  );

  checkoutUrl.searchParams.set(
    "clientSecret",
    result.client_secret
  );

  return {
    intentionId: result.id,
    orderId: result.intention_order_id,
    checkoutUrl: checkoutUrl.toString()
  };
}
