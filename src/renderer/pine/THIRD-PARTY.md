# Public Pine library sources

`libraries.mjs` contains unmodified public sources as data. Copyright and license
headers remain inside each source. The new linker, parser and runtime changes
are separate from these source modules. No TradingView server or account is
required at runtime for these cached versions.

| Library | Version | Source |
| --- | --- | --- |
| Trendoscope/LineWrapper | 2 | https://www.tradingview.com/script/2TXJzqGg-LineWrapper/ |
| Trendoscope/arrays | 2 | https://www.tradingview.com/script/3Y5rlxWI-arrays/ |

Authors: Trendoscope Pty Ltd / Trendoscope and HeWhoMustNotBeNamed, as credited
in the original headers. Both libraries are under the
[MPL 2.0](https://mozilla.org/MPL/2.0/). Other Trendoscope libraries are CC BY-NC-SA 4.0 and are not included.

The exact original source for each module is supplied in `PINE_LIBRARY_SOURCES`
with its author header and source URL. Additional public libraries can be supplied
to `compilePine(source, {libraries: {'Author/Library/version': pineSource}})`;
unavailable versions produce an explicit diagnostic rather than an approximation.
