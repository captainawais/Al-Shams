"""
The software product's own identity — never the customer's business identity.

This is deliberately kept separate from `apps.company.models.Company` (the
customer's own business profile, set via the First-Run Setup Wizard and
editable in Company Settings). The two must never be conflated: the customer
sees their own business name everywhere in the app; this file only surfaces
in About Software / Help / Contact Support.
"""

PRODUCT_NAME = "Smart POS Software"
DEVELOPED_BY = "Engr. Awais Farooq"
POWERED_BY = "Tech Fact Official"
SUPPORT_EMAILS = ["techfactuk@gmail.com", "thetechstudyuk@gmail.com"]
