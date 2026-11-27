"""Gemini Enterprise × Tatvic visual system for Streamlit."""

PRODUCT_NAME = "Demand Intelligence"
PARTNER_LOCKUP = "Gemini Enterprise × Tatvic"
REPORT_PREFIX = "GeminiEnterprise_Tatvic"

GEMINI_STYLES = """
@import url('https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@8..144,400;8..144,500;8..144,600;8..144,700&family=Roboto:wght@400;500&display=swap');

html, body, [class*="css"] {
    font-family: "Google Sans Flex", "Roboto", system-ui, sans-serif;
}

.stApp {
    background:
        radial-gradient(ellipse 80% 50% at 10% -10%, rgba(66, 133, 244, 0.12), transparent 55%),
        radial-gradient(ellipse 60% 40% at 90% 0%, rgba(171, 71, 188, 0.10), transparent 50%),
        radial-gradient(ellipse 50% 30% at 50% 100%, rgba(52, 168, 83, 0.06), transparent 45%),
        #f8f9fa;
}

.block-container {
    max-width: 1280px;
    padding-top: 1rem;
    padding-bottom: 3.5rem;
}

#MainMenu, footer, header[data-testid="stHeader"] {
    visibility: hidden;
    height: 0;
}

[data-testid="stSidebar"] {
    background: linear-gradient(180deg, #ffffff 0%, #f1f3f4 100%);
    border-right: 1px solid #e8eaed;
}

[data-testid="stSidebar"] .stMarkdown h3 {
    font-size: 0.95rem;
    font-weight: 600;
    color: #3c4043;
}

.gemini-shell {
    margin-bottom: 1.5rem;
}

.gemini-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem;
    padding: 0.35rem 0 1.1rem;
    border-bottom: 1px solid #e8eaed;
    margin-bottom: 1.25rem;
}

.gemini-partner {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #5f6368;
}

.gemini-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: linear-gradient(135deg, #4285f4, #9b72cb, #ea4335);
}

.gemini-hero {
    padding: 1.75rem 2rem;
    border-radius: 24px;
    background: #ffffff;
    border: 1px solid #e8eaed;
    box-shadow: 0 1px 3px rgba(60, 64, 67, 0.08);
}

.gemini-title {
    font-size: 2.35rem;
    font-weight: 600;
    line-height: 1.15;
    margin: 0.35rem 0 0.5rem;
    background: linear-gradient(90deg, #4285f4 0%, #9b72cb 45%, #d96570 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
}

.gemini-subtitle {
    color: #5f6368;
    font-size: 1.02rem;
    max-width: 52rem;
    line-height: 1.5;
}

.gemini-pill-row {
    margin-top: 1rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
}

.gemini-pill {
    font-size: 0.75rem;
    font-weight: 500;
    color: #1a73e8;
    background: #e8f0fe;
    border: 1px solid #d2e3fc;
    padding: 0.35rem 0.75rem;
    border-radius: 999px;
}

.insight-card {
    padding: 1.25rem 1.35rem;
    border: 1px solid #e8eaed;
    border-radius: 16px;
    background: #ffffff;
    min-height: 105px;
    box-shadow: 0 1px 2px rgba(60, 64, 67, 0.06);
}

.insight-title {
    font-size: 0.72rem;
    font-weight: 600;
    color: #5f6368;
    text-transform: uppercase;
    letter-spacing: 0.06em;
}

.insight-value {
    font-size: 1.2rem;
    font-weight: 600;
    color: #202124;
    margin-top: 0.35rem;
}

.muted {
    color: #5f6368;
    font-size: 0.9rem;
}

div[data-testid="stRadio"] > div {
    flex-direction: row;
    gap: 0.35rem;
    background: #f1f3f4;
    padding: 0.25rem;
    border-radius: 999px;
    width: fit-content;
    border: 1px solid #e8eaed;
}

div[data-testid="stRadio"] label {
    background: transparent;
    border-radius: 999px;
    padding: 0.4rem 1rem;
    font-weight: 500;
    font-size: 0.88rem;
}

motion-example {
    display: none;
}

.stButton > button[kind="primary"] {
    background: linear-gradient(135deg, #1a73e8, #4285f4);
    border: none;
    border-radius: 999px;
    font-weight: 600;
    padding: 0.55rem 1.5rem;
    box-shadow: 0 1px 2px rgba(26, 115, 232, 0.35);
}

.stButton > button[kind="primary"]:hover {
    background: linear-gradient(135deg, #1557b0, #1a73e8);
    border: none;
}

[data-testid="stExpander"] {
    border: 1px solid #e8eaed;
    border-radius: 12px;
    background: #fff;
}

h3 {
    font-weight: 600 !important;
    color: #202124 !important;
}
"""