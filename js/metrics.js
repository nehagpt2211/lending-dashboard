/*
  Shared metric helpers for the HarborLend dashboard.
  These functions only read local demo data. They do not call a server API.
*/
(function (global) {
  const METRIC_LABELS = {
    impressions: "Impressions",
    clicks: "Clicks",
    applicationsStarted: "Applications started",
    applicationsCompleted: "Applications completed",
    offersMade: "Offers made",
    offersAccepted: "Offers accepted",
    loansIssued: "Loans issued",
    activeUsers: "Active users",
    returningUsers: "Returning users",
  };

  function safeDiv(numerator, denominator) {
    if (!denominator) return null;
    return numerator / denominator;
  }

  // Add every count field across a list of daily rows.
  function sumRows(rows) {
    const totals = {
      impressions: 0,
      clicks: 0,
      applicationsStarted: 0,
      applicationsCompleted: 0,
      offersMade: 0,
      offersAccepted: 0,
      loansIssued: 0,
      activeUsers: 0,
      returningUsers: 0,
    };

    rows.forEach((row) => {
      Object.keys(totals).forEach((key) => {
        totals[key] += row[key] || 0;
      });
    });

    return totals;
  }

  // Turn raw totals into the named rates used on the dashboard.
  function ratesFromTotals(totals) {
    return {
      ctr: safeDiv(totals.clicks, totals.impressions),
      applicationRate: safeDiv(totals.applicationsStarted, totals.clicks),
      completionRate: safeDiv(totals.applicationsCompleted, totals.applicationsStarted),
      cr: safeDiv(totals.loansIssued, totals.applicationsStarted),
      rr: safeDiv(totals.applicationsStarted, totals.impressions), // Response rate
      offerRate: safeDiv(totals.offersMade, totals.applicationsCompleted),
      takeRate: safeDiv(totals.offersAccepted, totals.offersMade),
      issuanceRate: safeDiv(totals.loansIssued, totals.offersAccepted),
    };
  }

  function filterRows(rows, filters) {
    return rows.filter((row) => {
      if (row.date < filters.start || row.date > filters.end) return false;
      if (filters.channel !== "all" && row.channel !== filters.channel) return false;
      if (filters.segment !== "all" && row.segment !== filters.segment) return false;
      return true;
    });
  }

  // Collapse channel/segment rows into one record per date for the trend chart.
  function groupByDate(rows) {
    const byDate = {};
    rows.forEach((row) => {
      if (!byDate[row.date]) byDate[row.date] = [];
      byDate[row.date].push(row);
    });

    return Object.keys(byDate)
      .sort()
      .map((date) => {
        const totals = sumRows(byDate[date]);
        return { date, ...totals, ...ratesFromTotals(totals) };
      });
  }

  function groupByChannelSegment(rows) {
    const groups = {};
    rows.forEach((row) => {
      const key = row.channel + "||" + row.segment;
      if (!groups[key]) groups[key] = [];
      groups[key].push(row);
    });

    return Object.keys(groups)
      .sort()
      .map((key) => {
        const [channel, segment] = key.split("||");
        const totals = sumRows(groups[key]);
        return { channel, segment, ...totals, ...ratesFromTotals(totals) };
      });
  }

  function formatCount(value) {
    return new Intl.NumberFormat("en-US").format(Math.round(value || 0));
  }

  // Show rates as percentages. Empty denominators become an em dash.
  function formatPct(rate, digits) {
    if (rate === null || rate === undefined || Number.isNaN(rate)) return "—";
    return (rate * 100).toFixed(digits == null ? 1 : digits) + "%";
  }

  function isWeekend(isoDate) {
    const day = new Date(isoDate + "T00:00:00").getDay();
    return day === 0 || day === 6;
  }

  function average(rows, key) {
    if (!rows.length) return 0;
    return rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
  }

  function inRange(date, start, end) {
    return date >= start && date <= end;
  }

  /*
    Build short explanations from the currently filtered daily totals.
    Each item includes the values used so a reader can check the claim.
  */
  function buildExplanations(daily, filters, dataset) {
    const explanations = [];
    if (!daily.length) return explanations;

    const totals = sumRows(daily);
    const rates = ratesFromTotals(totals);
    const events = dataset.events;

    const weekendDays = daily.filter((day) => isWeekend(day.date));
    const weekdayDays = daily.filter((day) => !isWeekend(day.date));
    if (weekendDays.length && weekdayDays.length) {
      const weekendImpr = average(weekendDays, "impressions");
      const weekdayImpr = average(weekdayDays, "impressions");
      const weekendClicks = average(weekendDays, "clicks");
      const weekdayClicks = average(weekdayDays, "clicks");
      explanations.push({
        id: "weekend",
        title: "Weekends run quieter than weekdays",
        body:
          "Average daily impressions and clicks drop on Saturday and Sunday in this filtered view.",
        values:
          "Weekend impressions/day " +
          formatCount(weekendImpr) +
          " vs weekday " +
          formatCount(weekdayImpr) +
          ". Weekend clicks/day " +
          formatCount(weekendClicks) +
          " vs weekday " +
          formatCount(weekdayClicks) +
          ".",
      });
    }

    const campaignDays = daily.filter((day) =>
      inRange(day.date, events.campaignStart, events.campaignEnd)
    );
    const nonCampaignDays = daily.filter(
      (day) => !inRange(day.date, events.campaignStart, events.campaignEnd)
    );
    if (campaignDays.length && nonCampaignDays.length) {
      const campaignImpr = average(campaignDays, "impressions");
      const otherImpr = average(nonCampaignDays, "impressions");
      const campaignClicks = average(campaignDays, "clicks");
      const otherClicks = average(nonCampaignDays, "clicks");
      const campaignCompletion = safeDiv(
        campaignDays.reduce((sum, day) => sum + day.applicationsCompleted, 0),
        campaignDays.reduce((sum, day) => sum + day.applicationsStarted, 0)
      );
      const otherCompletion = safeDiv(
        nonCampaignDays.reduce((sum, day) => sum + day.applicationsCompleted, 0),
        nonCampaignDays.reduce((sum, day) => sum + day.applicationsStarted, 0)
      );
      explanations.push({
        id: "campaign",
        title: "The mid-period campaign lifted traffic, not completion",
        body:
          "From " +
          events.campaignStart +
          " to " +
          events.campaignEnd +
          ", impressions and clicks rose, while a smaller share of started applications was completed.",
        values:
          "Campaign impressions/day " +
          formatCount(campaignImpr) +
          " vs other days " +
          formatCount(otherImpr) +
          ". Campaign clicks/day " +
          formatCount(campaignClicks) +
          " vs other days " +
          formatCount(otherClicks) +
          ". Completion rate during the campaign " +
          formatPct(campaignCompletion) +
          " vs " +
          formatPct(otherCompletion) +
          " on other days.",
      });
    }

    const beforeFix = daily.filter((day) => day.date < events.flowImprovement);
    const afterFix = daily.filter((day) => day.date >= events.flowImprovement);
    if (beforeFix.length && afterFix.length) {
      const beforeCompletion = safeDiv(
        beforeFix.reduce((sum, day) => sum + day.applicationsCompleted, 0),
        beforeFix.reduce((sum, day) => sum + day.applicationsStarted, 0)
      );
      const afterCompletion = safeDiv(
        afterFix.reduce((sum, day) => sum + day.applicationsCompleted, 0),
        afterFix.reduce((sum, day) => sum + day.applicationsStarted, 0)
      );
      const beforeCompleted = average(beforeFix, "applicationsCompleted");
      const afterCompleted = average(afterFix, "applicationsCompleted");
      explanations.push({
        id: "flow",
        title: "Completed applications rose after the flow improvement",
        body:
          "Starting " +
          events.flowImprovement +
          ", the application form was easier to finish, so more started applications reached completion.",
        values:
          "Completion rate before the change " +
          formatPct(beforeCompletion) +
          " vs after " +
          formatPct(afterCompletion) +
          ". Completed applications/day before " +
          formatCount(beforeCompleted) +
          " vs after " +
          formatCount(afterCompleted) +
          ".",
      });
    }

    if (daily.length >= 8) {
      const mid = Math.floor(daily.length / 2);
      const first = daily.slice(0, mid);
      const second = daily.slice(mid);
      const firstTotals = sumRows(first);
      const secondTotals = sumRows(second);
      const firstCr = ratesFromTotals(firstTotals).cr;
      const secondCr = ratesFromTotals(secondTotals).cr;
      explanations.push({
        id: "cr-halves",
        title: "Conversion rate in the first half vs second half of this range",
        body:
          "CR is loans issued divided by applications started. Comparing the two halves shows whether lending conversion moved inside the selected dates.",
        values:
          "First half CR " +
          formatPct(firstCr, 2) +
          " (" +
          formatCount(firstTotals.loansIssued) +
          " loans / " +
          formatCount(firstTotals.applicationsStarted) +
          " starts). Second half CR " +
          formatPct(secondCr, 2) +
          " (" +
          formatCount(secondTotals.loansIssued) +
          " loans / " +
          formatCount(secondTotals.applicationsStarted) +
          " starts).",
      });
    }

    explanations.push({
      id: "slice-rates",
      title: "Current filter totals and rates",
      body:
        "These figures use the selected dates" +
        (filters.channel !== "all" ? ", channel " + filters.channel : ", all channels") +
        (filters.segment !== "all" ? ", and segment " + filters.segment : ", and all segments") +
        ". Take rate and issuance rate vary by segment and channel in the demo data.",
      values:
        "CTR " +
        formatPct(rates.ctr) +
        ", application rate " +
        formatPct(rates.applicationRate) +
        ", response rate " +
        formatPct(rates.rr, 2) +
        ", offer rate " +
        formatPct(rates.offerRate) +
        ", take rate " +
        formatPct(rates.takeRate) +
        ", issuance rate " +
        formatPct(rates.issuanceRate) +
        ", CR " +
        formatPct(rates.cr, 2) +
        ".",
    });

    return explanations;
  }

  global.LendingMetrics = {
    METRIC_LABELS,
    sumRows,
    ratesFromTotals,
    filterRows,
    groupByDate,
    groupByChannelSegment,
    formatCount,
    formatPct,
    buildExplanations,
  };
})(window);
