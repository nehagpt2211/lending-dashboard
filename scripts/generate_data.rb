# Builds 90 days of fictional daily lending metrics.
# Run from the project folder: ruby scripts/generate_data.rb

require "json"
require "date"
require "fileutils"

srand(20261003) # Keep the demo numbers stable each time this script is run.

START_DATE = Date.new(2026, 10, 3)
END_DATE = Date.new(2026, 12, 31)
CAMPAIGN_START = Date.new(2026, 11, 12)
CAMPAIGN_END = Date.new(2026, 11, 28)
FLOW_FIX_DATE = Date.new(2026, 12, 10)

# Channel rates are set in typical digital-lending ranges.
# CTR is clicks / impressions. Apply rate is apps / clicks.
CHANNELS = {
  "Paid search" => { impressions: 18_400, ctr: 0.034, apply_rate: 0.095 },
  "Paid social" => { impressions: 24_800, ctr: 0.011, apply_rate: 0.055 },
  "Organic search" => { impressions: 9_200, ctr: 0.052, apply_rate: 0.115 },
  "Email" => { impressions: 6_100, ctr: 0.064, apply_rate: 0.100 },
  "Partner" => { impressions: 4_400, ctr: 0.029, apply_rate: 0.088 },
}

SEGMENTS = {
  "Mass market" => { share: 0.50, apply_factor: 0.90, offer_rate: 0.68, take_rate: 0.36, issue_rate: 0.61, retention: 0.28 },
  "Near-prime" => { share: 0.32, apply_factor: 1.05, offer_rate: 0.75, take_rate: 0.47, issue_rate: 0.73, retention: 0.41 },
  "Prime" => { share: 0.18, apply_factor: 1.18, offer_rate: 0.83, take_rate: 0.54, issue_rate: 0.78, retention: 0.56 },
}

CHANNEL_TAKE_MOD = {
  "Paid search" => 1.00,
  "Paid social" => 0.92,
  "Organic search" => 1.04,
  "Email" => 1.06,
  "Partner" => 1.05,
}

CHANNEL_ISSUE_MOD = {
  "Paid search" => 1.00,
  "Paid social" => 0.96,
  "Organic search" => 1.02,
  "Email" => 1.03,
  "Partner" => 1.04,
}

def jitter(scale = 0.06)
  1.0 + ((rand - 0.5) * 2.0 * scale)
end

def clamp_rate(value)
  # Allow small but realistic rates, such as a 1% social CTR.
  [[value, 0.004].max, 0.95].min
end

# Convert a rate into a count without always rounding 1 * 0.6 up to 1.
# This keeps small daily slices from showing a 100% issuance rate.
def realize(base, rate)
  return 0 if base <= 0
  expected = base * rate
  whole = expected.floor
  fraction = expected - whole
  whole + (rand < fraction ? 1 : 0)
end

def weekend?(date)
  date.saturday? || date.sunday?
end

def in_campaign?(date)
  date >= CAMPAIGN_START && date <= CAMPAIGN_END
end

rows = []

(START_DATE..END_DATE).each do |date|
  CHANNELS.each do |channel, channel_cfg|
    SEGMENTS.each do |segment, segment_cfg|
      weekend_traffic = weekend?(date) ? 0.61 : 1.0
      campaign_on = in_campaign?(date)
      flow_fixed = date >= FLOW_FIX_DATE

      impressions = (
        channel_cfg[:impressions] * segment_cfg[:share] * weekend_traffic *
        (campaign_on ? 1.58 : 1.0) * jitter
      ).round

      ctr = clamp_rate(channel_cfg[:ctr] * (campaign_on ? 0.92 : 1.0) * jitter(0.05))
      clicks = [realize(impressions, ctr), impressions].min

      apply_rate = clamp_rate(channel_cfg[:apply_rate] * segment_cfg[:apply_factor] * (campaign_on ? 1.06 : 1.0) * jitter(0.05))
      applications_started = [realize(clicks, apply_rate), clicks].min

      completion_rate = 0.63
      completion_rate *= 0.78 if campaign_on
      completion_rate *= 1.18 if flow_fixed
      completion_rate = clamp_rate(completion_rate * jitter(0.04))
      applications_completed = [realize(applications_started, completion_rate), applications_started].min

      offer_rate = clamp_rate(segment_cfg[:offer_rate] * jitter(0.03))
      offers_made = [realize(applications_completed, offer_rate), applications_completed].min

      take_rate = clamp_rate(segment_cfg[:take_rate] * CHANNEL_TAKE_MOD[channel] * jitter(0.04))
      offers_accepted = [realize(offers_made, take_rate), offers_made].min

      issue_rate = clamp_rate(segment_cfg[:issue_rate] * CHANNEL_ISSUE_MOD[channel] * jitter(0.03))
      loans_issued = [realize(offers_accepted, issue_rate), offers_accepted].min

      weekend_activity = weekend?(date) ? 0.68 : 1.0
      active_users = [(clicks * 0.36 * weekend_activity * jitter(0.05)).round, 1].max
      returning_users = [
        (active_users * segment_cfg[:retention] * jitter(0.04)).round,
        0,
      ].max
      returning_users = [returning_users, active_users].min

      rows << {
        "date" => date.iso8601,
        "channel" => channel,
        "segment" => segment,
        "impressions" => impressions,
        "clicks" => clicks,
        "applicationsStarted" => applications_started,
        "applicationsCompleted" => applications_completed,
        "offersMade" => offers_made,
        "offersAccepted" => offers_accepted,
        "loansIssued" => loans_issued,
        "activeUsers" => active_users,
        "returningUsers" => returning_users,
      }
    end
  end
end

payload = {
  "appName" => "HarborLend",
  "generatedOn" => "2026-12-31",
  "period" => { "start" => START_DATE.iso8601, "end" => END_DATE.iso8601, "days" => 90 },
  "events" => {
    "campaignStart" => CAMPAIGN_START.iso8601,
    "campaignEnd" => CAMPAIGN_END.iso8601,
    "flowImprovement" => FLOW_FIX_DATE.iso8601,
  },
  "notes" => {
    "campaign" => "Mid-period awareness campaign from 2026-11-12 to 2026-11-28.",
    "flowImprovement" => "Application flow improvement starting 2026-12-10.",
  },
  "channels" => CHANNELS.keys,
  "segments" => SEGMENTS.keys,
  "rows" => rows,
}

out = File.expand_path("../data/metrics.json", __dir__)
FileUtils.mkdir_p(File.dirname(out))
File.write(out, JSON.pretty_generate(payload))
puts "Wrote #{rows.length} rows to #{out}"
