import API_BASE_URL from './apiBase';

export default async function handleGetGameEvals(requestBody) {
  try {
    const response = await fetch(`${API_BASE_URL}/eval/game`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      mode: 'cors',
    });
    if (!response.ok) {
      const err = Error('Network response was not ok');
      err.response = response;
      throw err;
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching current evaluation:', error);
    return { evaluation: 0 }
  }
};
