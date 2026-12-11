"""Check Responses API credentials and output validation without publishing test data."""
import os
import sys

from snow_quality import analyze_snow


def main():
    if not os.getenv('OPENAI_API_KEY'):
        print('OPENAI_API_KEY is not configured; optional AI check skipped.')
        return
    # Synthetic text, used only to check connectivity/schema. Never written to public/data.
    bulletin = {
        'metadata': {'data_elaboracio': '01/01/2000 00:00', 'valid_fins': '01/01/2000'},
        'qualitat_neu_text': 'Text de prova sintètic: neu dura al matí a les obagues. Als vessants assolellats hi ha crosta superficial.',
    }
    result = analyze_snow(bulletin)
    print(f"OpenAI connection and structured output check: {result['status']}")
    if result['status'] != 'ok':
        print('::warning::OpenAI check failed. Review API key permissions, model access and API billing.')
        sys.exit(1)


if __name__ == '__main__':
    main()
