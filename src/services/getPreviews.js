import API_BASE_URL from './apiBase';

export default async function handleGetPreviews(requestBody) {
  const response = await fetch(`${API_BASE_URL}/eval/previews`, {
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
  try {
    const data = await response.json();
    if (data.error) {
      alert(data.error);
      console.error(data.error)
      return { previews: [] };
    }
    return { previews: data };
  } catch (err) {
    console.log(err);
  }
};
