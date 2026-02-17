# Billing System Test Scenarios

## Table of Contents
1. [Token Balance Management](#1-token-balance-management)
2. [Subscription Lifecycle](#2-subscription-lifecycle)
3. [Plan Changes (Upgrades/Downgrades)](#3-plan-changes-upgradesdowngrades)
4. [Token Consumption & LLM Usage](#4-token-consumption--llm-usage)
5. [Top-up Purchases](#5-top-up-purchases)
6. [Webhook Processing](#6-webhook-processing)
7. [Edge Cases & Error Handling](#7-edge-cases--error-handling)
8. [Concurrency & Race Conditions](#8-concurrency--race-conditions)
9. [Frontend State Management](#9-frontend-state-management)
10. [Example Calculations](#10-example-calculations)

---

## 1. Token Balance Management

### 1.1 Initial Token Balance
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 1.1.1 | New user gets free trial tokens | New user, no userConfig | User signs up | tokenBalance = 1,000,000 (FREE_TRIAL_TOKENS) |
| 1.1.2 | Free tokens granted only once | freeTokensGranted = true | User logs in again | tokenBalance unchanged |
| 1.1.3 | Balance starts at 0 if free trial disabled | FREE_TRIAL_TOKENS = 0 | User signs up | tokenBalance = 0 |

### 1.2 Token Balance Queries
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 1.2.1 | Get current balance | tokenBalance = 500,000 | Call TokenService.getBalance(userId) | Returns 500,000 |
| 1.2.2 | Low balance detection | tokenBalance = 50,000 | Call TokenService.isLowBalance(userId) | Returns true (< 100,000 threshold) |
| 1.2.3 | Sufficient balance check | tokenBalance = 500,000 | Call hasSufficientTokens(userId, 1000) | Returns true |
| 1.2.4 | Insufficient balance check | tokenBalance = 500 | Call hasSufficientTokens(userId, 1000) | Returns false |

### 1.3 Token Deduction
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 1.3.1 | Normal deduction | tokenBalance = 100,000 | deductTokens(userId, 5,000) | newBalance = 95,000 |
| 1.3.2 | Deduction to exactly zero | tokenBalance = 5,000 | deductTokens(userId, 5,000) | newBalance = 0 |
| 1.3.3 | Deduction exceeds balance | tokenBalance = 1,000 | deductTokens(userId, 5,000) | newBalance = 0 (GREATEST(0, balance - tokens)) |
| 1.3.4 | Deduction from zero balance | tokenBalance = 0 | deductTokens(userId, 1,000) | newBalance = 0 |

### 1.4 Token Credit
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 1.4.1 | Credit tokens (subscription) | tokenBalance = 100,000 | creditTokens(userId, 500,000, "subscription") | newBalance = 600,000 |
| 1.4.2 | Credit tokens (topup) | tokenBalance = 50,000 | creditTokens(userId, 10,000, "topup") | newBalance = 60,000 |
| 1.4.3 | Idempotent credit (first time) | tokenBalance = 100,000 | creditTokensIdempotent(userId, 50,000, "subscription", "key123") | newBalance = 150,000, alreadyProcessed = false |
| 1.4.4 | Idempotent credit (duplicate) | Previous credit with "key123" done | creditTokensIdempotent(userId, 50,000, "subscription", "key123") | newBalance unchanged, alreadyProcessed = true |

---

## 2. Subscription Lifecycle

### 2.1 New Subscription
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 2.1.1 | Create checkout without billing details | No billingAddress | Select plan | Show BillingDetailsModal |
| 2.1.2 | Create checkout with billing details | billingAddress exists | Select plan | Redirect to Dodo checkout |
| 2.1.3 | Checkout success callback | Return from Dodo with ?success=true | Load pricing page | Toast: "Payment successful!" |
| 2.1.4 | Subscription activated via webhook | payment.succeeded received | Webhook processed | subscription.status = "active", tokens credited |

### 2.2 Subscription Status
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 2.2.1 | Get billing status | Active subscription exists | GET /billing/status | Returns tokenBalance + subscription with plan details |
| 2.2.2 | No subscription | No subscription | GET /billing/status | subscription = null, canPurchaseTopup = true |
| 2.2.3 | Subscription on hold | Payment failed | GET /billing/status | subscription.status = "on_hold" |

### 2.3 Subscription Cancellation
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 2.3.1 | Cancel at period end | Active subscription | cancelSubscription(immediate: false) | cancelAtPeriodEnd = true, status = "active" |
| 2.3.2 | Cancel immediately | Active subscription | cancelSubscription(immediate: true) | status = "cancelled", cancelledAt = now |
| 2.3.3 | Reactivate before period end | cancelAtPeriodEnd = true | reactivateSubscription() | cancelAtPeriodEnd = false |
| 2.3.4 | Reactivate already active | cancelAtPeriodEnd = false | reactivateSubscription() | Error: "Subscription is not scheduled for cancellation" |
| 2.3.5 | Tokens persist after cancel | tokenBalance = 50,000, cancelled | Access account | tokenBalance still 50,000 (never expires) |

### 2.4 Subscription Renewal
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 2.4.1 | Auto-renewal success | Active subscription, period ends | payment.succeeded webhook | New tokens credited, currentPeriodEnd updated |
| 2.4.2 | Renewal payment failed | Active subscription, period ends | payment.failed webhook | subscription.status = "on_hold" |
| 2.4.3 | Renewal after on_hold fixed | Was on_hold, payment retry succeeds | payment.succeeded webhook | status = "active", tokens credited |

---

## 3. Plan Changes (Upgrades/Downgrades)

### 3.1 Upgrade (Immediate)
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 3.1.1 | Upgrade same interval | Monthly $25 (500K tokens) | Upgrade to Monthly $50 (1.5M tokens) | Charge $25 diff, +1M tokens after payment confirms |
| 3.1.2 | Upgrade to yearly | Monthly $25 | Upgrade to Yearly $250 | Charge price diff, new yearly tokens after confirmation |
| 3.1.3 | Upgrade pending state | Upgrade initiated | Check subscription | planChangeType = "upgrade", pendingPlanId set |
| 3.1.4 | Upgrade completion via webhook | payment.succeeded for upgrade | Webhook processed | planId = newPlan, pendingPlanId = null, tokens credited |
| 3.1.5 | Upgrade payment failed | User card declined | payment.failed webhook | planChangeType cleared, status = "on_hold" |
| 3.1.6 | Already on plan | Currently on Pro | Select Pro | Error: "You are already on this plan" |
| 3.1.7 | Plan already pending | Pro scheduled | Select Pro again | Error: "This plan is already scheduled" |

### 3.2 Downgrade (Scheduled)
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 3.2.1 | Downgrade same interval | Monthly $50 (1.5M tokens) | Downgrade to Monthly $25 (500K tokens) | Scheduled for period end, no immediate charge |
| 3.2.2 | Downgrade pending state | Downgrade initiated | Check subscription | planChangeType = "downgrade", pendingPlanId set, cancelAtPeriodEnd = true |
| 3.2.3 | Downgrade executes at period end | Period ends | subscription.cancelled webhook | New subscription created with new plan |
| 3.2.4 | Cancel pending downgrade | pendingPlanId set | cancelDowngrade() | pendingPlanId = null, cancelAtPeriodEnd = false |
| 3.2.5 | Tokens kept during downgrade wait | tokenBalance = 100K, downgrade pending | During billing period | tokenBalance unchanged, full access |

### 3.3 Interval Changes
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 3.3.1 | Monthly to Yearly (upgrade) | Monthly Pro $25 | Switch to Yearly Pro $250 | Treated as upgrade (yearly is higher tier) |
| 3.3.2 | Yearly to Monthly (downgrade) | Yearly Pro $250 | Switch to Monthly Pro $25 | Scheduled downgrade for period end |

---

## 4. Token Consumption & LLM Usage

### 4.1 Pre-Chat Validation
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 4.1.1 | Sufficient tokens to start | tokenBalance >= 1000 | Start chat | Chat proceeds normally |
| 4.1.2 | Insufficient tokens to start | tokenBalance = 500 | Start chat | Error: "INSUFFICIENT_TOKENS" |
| 4.1.3 | Exactly minimum tokens | tokenBalance = 1000 | Start chat | Chat proceeds (>= check) |
| 4.1.4 | Billing disabled | BILLING_ENABLED = false | Start chat with 0 tokens | Chat proceeds (bypass) |

### 4.2 Token Calculation with Model Multipliers

**Baseline: Claude Sonnet 4 = 1.0x**

| # | Model | Raw Input | Raw Output | Cache Read | Cache Write | Billing Tokens |
|---|-------|-----------|------------|------------|-------------|----------------|
| 4.2.1 | Claude Sonnet 4 | 1,000 | 500 | 0 | 0 | 1,500 |
| 4.2.2 | Claude Opus 4 | 1,000 | 500 | 0 | 0 | 7,500 (5x) |
| 4.2.3 | Claude Haiku 3.5 | 1,000 | 500 | 0 | 0 | 401 (0.267x) |
| 4.2.4 | GPT-4o | 1,000 | 500 | 0 | 0 | 1,167 |
| 4.2.5 | GPT-4o-mini | 1,000 | 500 | 0 | 0 | 70 |
| 4.2.6 | Gemini 2.0 Flash | 1,000 | 500 | 0 | 0 | 47 |

### 4.3 Cache Token Calculations

| # | Scenario | Raw Tokens | Calculation | Billing Tokens |
|---|----------|------------|-------------|----------------|
| 4.3.1 | Sonnet with cache read | 1000 input, 500 cache read | (1000 * 1.0) + (500 * 0.1) = 1050 | 1,050 |
| 4.3.2 | Sonnet with cache write | 1000 input, 200 cache write | (1000 * 1.0) + (200 * 1.25) = 1250 | 1,250 |
| 4.3.3 | Opus with cache | 1000 input, 500 cache read | (1000 * 5.0) + (500 * 0.5) = 5250 | 5,250 |

### 4.4 Multi-Model Session
| # | Scenario | Model Usage | Calculation | Total Billing |
|---|----------|-------------|-------------|---------------|
| 4.4.1 | Sonnet + Haiku | Sonnet: 1000in/500out, Haiku: 2000in/1000out | (1500 * 1.0) + (3000 * 0.267) | 2,301 |
| 4.4.2 | Opus + Flash | Opus: 500in/200out, Flash: 5000in/2000out | (700 * 5.0) + (7000 * 0.03) | 3,710 |

### 4.5 Post-Chat Deduction
| # | Scenario | Starting Balance | Usage | Ending Balance |
|---|----------|------------------|-------|----------------|
| 4.5.1 | Normal deduction | 100,000 | 5,000 billing tokens | 95,000 |
| 4.5.2 | Large usage | 100,000 | 80,000 billing tokens | 20,000 |
| 4.5.3 | Usage exceeds balance | 10,000 | 15,000 billing tokens | 0 (clamped) |
| 4.5.4 | Zero usage (error) | 100,000 | 0 | 100,000 |

---

## 5. Top-up Purchases

### 5.1 Price Calculation
| # | Tokens | Calculation | Price |
|---|--------|-------------|-------|
| 5.1.1 | 1,000 | 1 * $3.00 | $3.00 |
| 5.1.2 | 5,000 | 5 * $3.00 | $15.00 |
| 5.1.3 | 10,000 | 10 * $3.00 | $30.00 |
| 5.1.4 | 100,000 | 100 * $3.00 | $300.00 |
| 5.1.5 | 1,500 | 1.5 * $3.00 | $4.50 |

### 5.2 Top-up Flow
| # | Scenario | Precondition | Action | Expected Result |
|---|----------|--------------|--------|-----------------|
| 5.2.1 | Valid topup | tokens >= 1000 | Create topup checkout | Redirect to Dodo |
| 5.2.2 | Below minimum | tokens = 500 | Create topup checkout | Error: "Minimum purchase is 1,000 tokens" |
| 5.2.3 | Topup success webhook | payment.succeeded with topup product | Webhook processed | Tokens credited via idempotent service |
| 5.2.4 | Duplicate topup webhook | Same payment_id twice | Second webhook | alreadyProcessed = true, no duplicate credit |

---

## 6. Webhook Processing

### 6.1 Subscription Webhooks
| # | Event | Action | Expected Result |
|---|-------|--------|-----------------|
| 6.1.1 | subscription.active | New subscription | Update status = "active", NO token credit (payment.succeeded does that) |
| 6.1.2 | subscription.updated | After changePlan | Log confirmation, actual credit via payment webhook |
| 6.1.3 | subscription.renewed | Auto-renewal | Update period dates, NO token credit |
| 6.1.4 | subscription.cancelled | User cancelled | status = "cancelled", or trigger downgrade completion |
| 6.1.5 | subscription.on_hold | Payment failed | status = "on_hold" |

### 6.2 Payment Webhooks
| # | Event | Scenario | Expected Result |
|---|-------|----------|-----------------|
| 6.2.1 | payment.succeeded | New subscription | Credit plan tokens, create SUCCEEDED transaction |
| 6.2.2 | payment.succeeded | Renewal | Credit plan tokens, create SUCCEEDED transaction |
| 6.2.3 | payment.succeeded | Upgrade | Call completeUpgrade(), credit token difference |
| 6.2.4 | payment.succeeded | Topup | Credit purchased tokens |
| 6.2.5 | payment.failed | Any | Create FAILED transaction, update subscription status if applicable |

### 6.3 Webhook Idempotency
| # | Scenario | Action | Expected Result |
|---|----------|--------|-----------------|
| 6.3.1 | First webhook | payment.succeeded | Process normally |
| 6.3.2 | Duplicate webhook (same payment_id) | payment.succeeded again | Skip credit, alreadyProcessed = true |
| 6.3.3 | Different payment same user | New payment_id | Process as new credit |

### 6.4 Missing Data Handling
| # | Scenario | Missing Field | Expected Result |
|---|----------|---------------|-----------------|
| 6.4.1 | No customer_id | subscription.active | Log error, skip processing |
| 6.4.2 | User not found | Valid customer_id, no userConfig | Log error, skip processing |
| 6.4.3 | Plan not found | Invalid product_id | Log error, skip processing |

---

## 7. Edge Cases & Error Handling

### 7.1 Billing Details
| # | Scenario | Action | Expected Result |
|---|----------|--------|-----------------|
| 7.1.1 | Save billing details | POST with address | billingAddress saved, hasBillingDetails = true |
| 7.1.2 | Update billing details | POST with new address | Address updated |
| 7.1.3 | Missing required field | POST without country | Validation error |

### 7.2 Subscription Errors
| # | Scenario | Action | Expected Result |
|---|----------|--------|-----------------|
| 7.2.1 | Cancel non-existent | Cancel with wrong ID | Error: "Subscription not found" |
| 7.2.2 | Change plan no subscription | changePlan() | Error: "Subscription not found" |
| 7.2.3 | Invalid plan ID | changePlan to fake plan | Error: "New plan not found" |
| 7.2.4 | Cancel no pending downgrade | cancelDowngrade() with none pending | Error: "No pending plan change to cancel" |

### 7.3 Token Exhaustion
| # | Scenario | State | Expected Behavior |
|---|----------|-------|-------------------|
| 7.3.1 | Tokens exhausted mid-chat | Balance goes to 0 during execution | Current chat completes, next chat blocked |
| 7.3.2 | Zero tokens new chat | tokenBalance = 0 | Chat blocked with INSUFFICIENT_TOKENS |
| 7.3.3 | Low balance warning | tokenBalance < 100,000 | isLowBalance = true, show warning UI |

---

## 8. Concurrency & Race Conditions

### 8.1 Concurrent Token Operations
| # | Scenario | Action | Expected Result |
|---|----------|--------|-----------------|
| 8.1.1 | Concurrent deductions | Two chats finish simultaneously | Atomic SQL ensures both deductions applied correctly |
| 8.1.2 | Credit during deduction | Topup webhook + chat finish | Both operations complete, final balance correct |
| 8.1.3 | Duplicate webhook + credit | Same webhook twice | Idempotency key prevents double credit |

### 8.2 Subscription Race Conditions
| # | Scenario | Action | Expected Result |
|---|----------|--------|-----------------|
| 8.2.1 | Upgrade during renewal | Upgrade initiated, renewal webhook arrives | Upgrade takes precedence if pending |
| 8.2.2 | Double upgrade click | User clicks upgrade twice | First creates checkout, second uses same pending state |
| 8.2.3 | Cancel during downgrade | User cancels while downgrade pending | Clear pending state, process cancellation |

---

## 9. Frontend State Management

### 9.1 Billing Store
| # | Scenario | Action | Expected State |
|---|----------|--------|----------------|
| 9.1.1 | Initial load | fetchBillingStatus() | tokenBalance, subscription populated |
| 9.1.2 | Cached response | fetchBillingStatus() within 1 min | Return cached data |
| 9.1.3 | Force refresh | fetchBillingStatus({ force: true }) | Fresh API call |
| 9.1.4 | Optimistic deduction | Chat completes | decrementTokens() updates UI immediately |

### 9.2 Upgrade Polling
| # | Scenario | Polling Result | Expected Behavior |
|---|----------|----------------|-------------------|
| 9.2.1 | Upgrade succeeds | planId changed, planChangeType cleared | Toast success, stop polling |
| 9.2.2 | Upgrade fails | status = "on_hold" | Toast error, stop polling |
| 9.2.3 | Polling timeout | 60 seconds elapsed | Toast info "processing", stop polling |
| 9.2.4 | Upgrade in progress | planChangeType = "upgrade" | Continue polling with exponential backoff |

### 9.3 UI Selectors
| # | Selector | Condition | Return Value |
|---|----------|-----------|--------------|
| 9.3.1 | useIsTokensExhausted | tokenBalance = 0 | true |
| 9.3.2 | useIsTokensLow | tokenBalance = 50,000 | true (< 100,000) |
| 9.3.3 | useHasActiveSubscription | status = "active" | true |
| 9.3.4 | useHasPendingDowngrade | pendingPlanId set, planChangeType = "downgrade" | true |
| 9.3.5 | useHasPendingUpgrade | planChangeType = "upgrade" | true |

---

## 10. Example Calculations

### 10.1 Complete Chat Session Example

**Scenario:** User on Pro plan ($50/month, 1.5M tokens), starts with 500,000 tokens

**Chat uses:**
- Claude Sonnet 4: 2,000 input + 1,000 output + 500 cache read
- Claude Haiku 3.5: 5,000 input + 2,000 output (for quick tasks)

**Calculation:**
```
Sonnet billing:
  Input:      2,000 * 1.0    = 2,000
  Output:     1,000 * 1.0    = 1,000
  Cache read:   500 * 0.1    =    50
  Subtotal:                  = 3,050 tokens

Haiku billing:
  Input:      5,000 * 0.267  = 1,335
  Output:     2,000 * 0.267  =   534
  Subtotal:                  = 1,869 tokens

Total billing tokens: 3,050 + 1,869 = 4,919 tokens

Starting balance:  500,000
Tokens deducted:    -4,919
Ending balance:    495,081
```

### 10.2 Plan Upgrade Example

**Scenario:** User on Starter ($25/month, 500K tokens) upgrades to Pro ($50/month, 1.5M tokens)

**Current state:**
- tokenBalance: 200,000 (300K used this month)
- 15 days remaining in billing period

**Calculation:**
```
Price difference:     $50 - $25 = $25 (charged immediately)
Token difference: 1,500,000 - 500,000 = 1,000,000

New balance after upgrade: 200,000 + 1,000,000 = 1,200,000 tokens
```

### 10.3 Plan Downgrade Example

**Scenario:** User on Pro ($50/month, 1.5M tokens) downgrades to Starter ($25/month, 500K tokens)

**Current state:**
- tokenBalance: 800,000
- 10 days remaining in billing period

**Result:**
```
Immediate effect: None
- Keep current Pro access for 10 days
- Keep current 800,000 tokens

At period end:
- New subscription created with Starter plan
- 500,000 NEW tokens credited (from Starter plan)
- Total balance: 800,000 + 500,000 = 1,300,000 tokens
```

### 10.4 Top-up Calculation Example

**Scenario:** User purchases 25,000 tokens

**Calculation:**
```
Rate: $3.00 per 1,000 tokens

25,000 tokens / 1,000 = 25 units
25 units * $3.00 = $75.00

User pays: $75.00
Tokens credited: 25,000
```

### 10.5 Model Cost Comparison Example

**Scenario:** 10,000 input + 5,000 output tokens across different models

| Model | Input Multiplier | Output Multiplier | Billing Tokens | Relative Cost |
|-------|------------------|-------------------|----------------|---------------|
| Claude Sonnet 4 | 1.0 | 1.0 | 15,000 | 1.00x (baseline) |
| Claude Opus 4 | 5.0 | 5.0 | 75,000 | 5.00x |
| Claude Haiku 3.5 | 0.267 | 0.267 | 4,005 | 0.27x |
| GPT-4o | 0.833 | 0.667 | 11,665 | 0.78x |
| GPT-4o-mini | 0.05 | 0.04 | 700 | 0.05x |
| Gemini 2.0 Flash | 0.033 | 0.027 | 465 | 0.03x |
| Gemini 1.5 Pro | 0.417 | 0.333 | 5,835 | 0.39x |

### 10.6 Cache Savings Example

**Scenario:** User has a long system prompt (10,000 tokens) that gets cached

**First request (cache write):**
```
System prompt:  10,000 * 1.25 = 12,500 (25% more for cache creation)
User message:    1,000 * 1.0  =  1,000
Response:        2,000 * 1.0  =  2,000
Total:                        = 15,500 billing tokens
```

**Subsequent requests (cache read):**
```
System prompt:  10,000 * 0.1  =  1,000 (90% savings!)
User message:    1,000 * 1.0  =  1,000
Response:        2,000 * 1.0  =  2,000
Total:                        =  4,000 billing tokens
```

**Savings per subsequent request:** 15,500 - 4,000 = 11,500 tokens (74% savings)

---

## Test Execution Checklist

### Manual Testing Priority Order:

1. **Critical Path (Test First)**
   - [ ] 1.1.1 - New user free trial tokens
   - [ ] 2.1.4 - Subscription activation
   - [ ] 4.1.1 - Chat with sufficient tokens
   - [ ] 4.1.2 - Chat blocked with insufficient tokens
   - [ ] 6.2.1 - Payment succeeded webhook

2. **Subscription Management**
   - [ ] 2.3.1 - Cancel at period end
   - [ ] 2.3.3 - Reactivate subscription
   - [ ] 3.1.1 - Upgrade same interval
   - [ ] 3.2.1 - Downgrade same interval
   - [ ] 3.2.4 - Cancel pending downgrade

3. **Token Operations**
   - [ ] 1.3.1 - Normal token deduction
   - [ ] 1.4.3 - Idempotent credit
   - [ ] 4.2.1-4.2.6 - Model multiplier calculations
   - [ ] 5.2.3 - Top-up webhook

4. **Edge Cases**
   - [ ] 1.3.3 - Deduction exceeds balance
   - [ ] 6.3.2 - Duplicate webhook handling
   - [ ] 8.1.1 - Concurrent deductions

5. **Frontend**
   - [ ] 9.1.1 - Initial billing status load
   - [ ] 9.2.1 - Upgrade polling success
   - [ ] 9.3.1-9.3.5 - All selector conditions

---

## 11. Complete Token Flow Examples

### 11.1 Full Chat Session Lifecycle

**Scenario:** User sends a message that uses multiple models

```
STEP 1: Pre-Chat Validation
├── User: tokenBalance = 100,000
├── Check: hasSufficientTokens(userId, 1000)
├── Result: true (100,000 >= 1,000)
└── Proceed to chat

STEP 2: Chat Execution (UsageStore records)
├── Entry 1: { modelId: "anthropic/claude-sonnet-4", agentName: "main", usage: { inputTokens: 2000, outputTokens: 800 } }
├── Entry 2: { modelId: "anthropic/claude-haiku-3.5", agentName: "tool", usage: { inputTokens: 500, outputTokens: 200 } }
└── Entry 3: { modelId: "anthropic/claude-sonnet-4", agentName: "main", usage: { inputTokens: 300, outputTokens: 400 } }

STEP 3: Calculate Normalized Tokens
├── Sonnet usage: 2000+300=2300 input, 800+400=1200 output
│   └── Normalized: (2300 * 1.0) + (1200 * 1.0) = 3,500
├── Haiku usage: 500 input, 200 output
│   └── Normalized: (500 * 0.267) + (200 * 0.267) = 187
└── Total: 3,500 + 187 = 3,687 billing tokens

STEP 4: Deduct Tokens
├── SQL: UPDATE userConfig SET tokenBalance = GREATEST(tokenBalance - 3687, 0)
├── Before: 100,000
└── After: 96,313
```

### 11.2 Token Calculation Formula Reference

```typescript
// For each model:
normalizedTokens =
    (inputTokens - cachedInputTokens - cacheCreationTokens) * inputMultiplier
  + outputTokens * outputMultiplier
  + cachedInputTokens * cacheReadMultiplier
  + cacheCreationTokens * cacheWriteMultiplier

// Result is ceiling-rounded per component
```

### 11.3 Detailed Model Multiplier Reference

| Model | Input | Output | Cache Read | Cache Write |
|-------|-------|--------|------------|-------------|
| **Anthropic** |
| claude-sonnet-4 | 1.0 | 1.0 | 0.1 | 1.25 |
| claude-opus-4 | 5.0 | 5.0 | 0.5 | 6.25 |
| claude-haiku-3.5 | 0.267 | 0.267 | 0.027 | 0.334 |
| **Google** |
| gemini-2.0-flash | 0.033 | 0.027 | 0.003 | 0.033 |
| gemini-1.5-pro | 0.417 | 0.333 | 0.042 | 0.52 |
| gemini-1.5-flash | 0.025 | 0.02 | 0.003 | 0.025 |
| **OpenAI** |
| gpt-4o | 0.833 | 0.667 | 0.417 | 0.833 |
| gpt-4o-mini | 0.05 | 0.04 | 0.025 | 0.05 |
| o1 | 5.0 | 5.0 | 2.5 | 5.0 |
| o1-mini | 1.0 | 1.33 | 0.5 | 1.0 |

### 11.4 Example: Same Task, Different Models

**Task:** Process 5,000 input + 2,000 output tokens

| Model | Calculation | Billing Tokens | Cost vs Baseline |
|-------|-------------|----------------|------------------|
| Sonnet 4 | (5000×1.0)+(2000×1.0) | 7,000 | 1.00x |
| Opus 4 | (5000×5.0)+(2000×5.0) | 35,000 | 5.00x |
| Haiku 3.5 | (5000×0.267)+(2000×0.267) | 1,869 | 0.27x |
| GPT-4o | (5000×0.833)+(2000×0.667) | 5,499 | 0.79x |
| GPT-4o-mini | (5000×0.05)+(2000×0.04) | 330 | 0.05x |
| Gemini Flash | (5000×0.033)+(2000×0.027) | 219 | 0.03x |

### 11.5 Example: Cache Optimization ROI

**Scenario:** System prompt of 8,000 tokens, called 10 times

**Without Cache:**
```
Each call: 8000 input × 1.0 = 8,000 billing tokens
Total: 8,000 × 10 = 80,000 billing tokens
```

**With Cache (Sonnet):**
```
First call (cache write): 8000 × 1.25 = 10,000 billing tokens
Subsequent calls (cache read): 8000 × 0.1 = 800 billing tokens each
Total: 10,000 + (800 × 9) = 17,200 billing tokens
Savings: 80,000 - 17,200 = 62,800 tokens (78% savings)
```

---

## 12. API Response Format Reference

### 12.1 Billing Status Response
```json
{
  "tokenBalance": 500000,
  "subscription": {
    "id": "sub_123",
    "planId": "plan_pro",
    "status": "active",
    "currentPeriodStart": "2024-01-01T00:00:00Z",
    "currentPeriodEnd": "2024-02-01T00:00:00Z",
    "cancelAtPeriodEnd": false,
    "pendingPlanId": null,
    "planChangeType": null,
    "plan": {
      "id": "plan_pro",
      "name": "Pro",
      "priceInCents": 5000,
      "creditsIncluded": 1500000,
      "interval": "monthly"
    }
  },
  "canPurchaseTopup": true,
  "isLowBalance": false
}
```

### 12.2 Plan Change Response (Upgrade)
```json
{
  "success": true,
  "type": "upgrade",
  "message": "Upgrading to Pro. 1,000,000 tokens will be added once payment confirms.",
  "effectiveImmediately": true,
  "pendingPayment": true,
  "newPlan": {
    "id": "plan_pro",
    "name": "Pro",
    "priceInCents": 5000,
    "creditsIncluded": 1500000
  },
  "estimatedTokenAdjustment": 1000000,
  "estimatedCharge": 2500
}
```

### 12.3 Plan Change Response (Downgrade)
```json
{
  "success": true,
  "type": "downgrade",
  "message": "Plan will change to Starter at the end of your billing period",
  "effectiveImmediately": false,
  "scheduledFor": "2024-02-01T00:00:00Z",
  "pendingPlan": {
    "id": "plan_starter",
    "name": "Starter"
  },
  "tokenAdjustment": 0
}
```

### 12.4 INSUFFICIENT_TOKENS Error Response
```json
{
  "type": "error",
  "error": {
    "code": "INSUFFICIENT_TOKENS",
    "message": "Insufficient tokens. You have 500 tokens, but need at least 1,000 to continue.",
    "currentBalance": 500,
    "requiredTokens": 1000
  }
}
```

---

## 13. Database State Verification Queries

### 13.1 Check User Token Balance
```sql
SELECT user_id, token_balance, free_tokens_granted, dodo_customer_id
FROM user_config
WHERE user_id = 'user_123';
```

### 13.2 Check Subscription State
```sql
SELECT
  s.id, s.plan_id, s.status,
  s.pending_plan_id, s.plan_change_type,
  s.current_period_start, s.current_period_end,
  s.cancel_at_period_end,
  p.name as plan_name, p.credits_included
FROM subscriptions s
JOIN plans p ON s.plan_id = p.id
WHERE s.user_id = 'user_123';
```

### 13.3 Check Recent Transactions
```sql
SELECT
  type, status, amount_in_cents,
  credits_granted, tokens_changed,
  balance_before, balance_after,
  idempotency_key, description,
  created_at
FROM transactions
WHERE user_id = 'user_123'
ORDER BY created_at DESC
LIMIT 10;
```

### 13.4 Verify Idempotency
```sql
-- Check if idempotency key exists (prevents duplicate processing)
SELECT COUNT(*) as count
FROM transactions
WHERE idempotency_key = 'payment_pay_123';
```

---

## Notes for Testing

1. **Webhook Testing:** Use Dodo's webhook test mode or ngrok to test webhook flows locally

2. **Idempotency Testing:** Call the same webhook endpoint twice with same payload to verify no duplicate credits

3. **Model Multiplier Verification:** Create test cases that use each model and verify the billing tokens match expected calculations

4. **Concurrent Operations:** Use multiple browser tabs or API clients to simulate race conditions

5. **Balance Verification:** Always check database directly after operations to verify calculations

6. **Transaction Audit:** Every token change should create a transaction record with before/after balances

7. **Environment Variables to Test:**
   - `BILLING_ENABLED=false` - Should bypass all token checks
   - `FREE_TRIAL_TOKENS=1000000` - Initial token grant
   - `DODO_TOPUP_PRODUCT_ID` - For topup webhook processing

8. **Frontend Testing Checklist:**
   - [ ] Billing status loads on app start
   - [ ] Token balance updates after chat
   - [ ] Low balance warning appears at < 100K tokens
   - [ ] Upgrade polling shows progress indicator
   - [ ] Plan change modal shows correct information
   - [ ] Paywall modal appears when tokens exhausted
