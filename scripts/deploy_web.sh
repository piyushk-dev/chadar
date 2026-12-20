#!/usr/bin/env bash
# Build the web app and publish it to AWS Amplify Hosting (manual deploy).
# Reads the API URL, app ID and map key from the CloudFormation stack.
set -euo pipefail
cd "$(dirname "$0")/.."
REGION=ap-south-1
STACK=chadar

out() { aws cloudformation describe-stacks --stack-name "$STACK" --region "$REGION" --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text | tr -d '\r'; }
API=$(out ApiUrl)
APP_ID=$(out WebAppId)
KEY=$(aws location describe-key --key-name chadar-maps --region "$REGION" --query Key --output text | tr -d '\r')

(cd web && npm run build)
cat > web/dist/config.js <<EOF
window.CHADAR = { api: '$API', mapKey: '$KEY', region: '$REGION', smsNumber: '+91 90000 12345' };
EOF

ZIP="$(mktemp -d)/site.zip"
(cd web/dist && python -c "import shutil,sys; shutil.make_archive(sys.argv[1][:-4], 'zip', '.')" "$ZIP")

read -r JOB URL < <(aws amplify create-deployment --app-id "$APP_ID" --branch-name main --region "$REGION" --query '[jobId,zipUploadUrl]' --output text | tr -d '\r')
curl -s -T "$ZIP" -H 'Content-Type: application/zip' "$URL" > /dev/null
aws amplify start-deployment --app-id "$APP_ID" --branch-name main --job-id "$JOB" --region "$REGION" --query 'jobSummary.status' --output text
echo "Deployed job $JOB to https://main.$APP_ID.amplifyapp.com"
